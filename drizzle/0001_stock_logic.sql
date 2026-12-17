-- Stock logic that must live in the database so it stays correct under concurrency.

-- Transaction numbers: IN-2026-00001, OUT-…, TRF-…, OPN-…
CREATE SEQUENCE IF NOT EXISTS transaction_number_in_seq;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS transaction_number_out_seq;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS transaction_number_transfer_seq;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS transaction_number_opname_seq;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION next_transaction_number(p_type transaction_type)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
	n bigint;
BEGIN
	n := nextval(format('transaction_number_%s_seq', p_type));
	RETURN (CASE p_type WHEN 'in' THEN 'IN' WHEN 'out' THEN 'OUT' WHEN 'transfer' THEN 'TRF' ELSE 'OPN' END)
		|| '-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY')
		|| '-' || lpad(n::text, 5, '0');
END
$$;
--> statement-breakpoint

-- Current stock per product per warehouse, derived from the ledger.
-- Outgoing movements are booked at the moving-average cost, so
-- sum(quantity * unit_cost) is always the value of what is left.
-- Costs keep 6 decimals: rounding the average to cents would leave a few
-- cents of value behind when stock reaches zero and skew the next average.
CREATE OR REPLACE VIEW stock_levels AS
SELECT
	product_id,
	warehouse_id,
	sum(quantity)::integer AS quantity,
	CASE WHEN sum(quantity) > 0
		THEN round(sum(quantity * unit_cost) / sum(quantity), 6)
		ELSE 0
	END::numeric(20, 6) AS avg_cost,
	CASE WHEN sum(quantity) = 0
		THEN 0
		ELSE round(sum(quantity * unit_cost), 2)
	END::numeric(14, 2) AS stock_value
FROM stock_movements
GROUP BY product_id, warehouse_id;
--> statement-breakpoint

-- Posts a draft/pending transaction: writes ledger movements and marks it posted.
-- Runs as one database transaction; any error rolls everything back.
CREATE OR REPLACE FUNCTION post_transaction(p_transaction_id uuid, p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
	t transactions%ROWTYPE;
	k record;
	it transaction_items%ROWTYPE;
	v_qty integer;
	v_cost numeric(20, 6);
	v_diff integer;
BEGIN
	SELECT * INTO t FROM transactions WHERE id = p_transaction_id FOR UPDATE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'TRANSACTION_NOT_FOUND' USING ERRCODE = 'P0002';
	END IF;
	IF t.status NOT IN ('draft', 'pending') THEN
		RAISE EXCEPTION 'TRANSACTION_NOT_POSTABLE' USING ERRCODE = 'P0001', DETAIL = format('status=%s', t.status);
	END IF;

	-- Serialize concurrent postings that touch the same product in the same warehouse.
	-- Stock is a sum over the ledger (there is no single row to lock), so we take
	-- transaction-scoped advisory locks, always in the same order to avoid deadlocks.
	FOR k IN
		SELECT DISTINCT ti.product_id, w.wid
		FROM transaction_items ti
		CROSS JOIN (VALUES (t.warehouse_id), (t.to_warehouse_id)) AS w (wid)
		WHERE ti.transaction_id = t.id AND w.wid IS NOT NULL
		ORDER BY ti.product_id, w.wid
	LOOP
		PERFORM pg_advisory_xact_lock(hashtextextended(k.product_id::text || ':' || k.wid::text, 0));
	END LOOP;

	FOR it IN SELECT * FROM transaction_items WHERE transaction_id = t.id ORDER BY id LOOP
		IF t.type <> 'opname' AND it.quantity <= 0 THEN
			RAISE EXCEPTION 'INVALID_QUANTITY' USING ERRCODE = 'P0001', DETAIL = format('product=%s', it.product_id);
		END IF;

		IF t.type = 'in' THEN
			v_cost := coalesce(it.unit_cost, (SELECT default_cost FROM products WHERE id = it.product_id));
			INSERT INTO stock_movements (product_id, warehouse_id, quantity, unit_cost, transaction_id, transaction_item_id)
			VALUES (it.product_id, t.warehouse_id, it.quantity, v_cost, t.id, it.id);
			UPDATE transaction_items SET unit_cost = round(v_cost, 2) WHERE id = it.id;

		ELSIF t.type IN ('out', 'transfer') THEN
			SELECT quantity, avg_cost INTO v_qty, v_cost
			FROM stock_levels WHERE product_id = it.product_id AND warehouse_id = t.warehouse_id;
			v_qty := coalesce(v_qty, 0);
			IF v_qty < it.quantity THEN
				RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING
					ERRCODE = 'P0001',
					DETAIL = format('product=%s available=%s requested=%s', it.product_id, v_qty, it.quantity);
			END IF;
			INSERT INTO stock_movements (product_id, warehouse_id, quantity, unit_cost, transaction_id, transaction_item_id)
			VALUES (it.product_id, t.warehouse_id, -it.quantity, v_cost, t.id, it.id);
			IF t.type = 'transfer' THEN
				INSERT INTO stock_movements (product_id, warehouse_id, quantity, unit_cost, transaction_id, transaction_item_id)
				VALUES (it.product_id, t.to_warehouse_id, it.quantity, v_cost, t.id, it.id);
			END IF;
			UPDATE transaction_items SET unit_cost = round(v_cost, 2) WHERE id = it.id;

		ELSE -- opname: book the difference between the physical count and the system stock
			IF it.counted_qty IS NULL THEN
				RAISE EXCEPTION 'COUNT_MISSING' USING ERRCODE = 'P0001', DETAIL = format('product=%s', it.product_id);
			END IF;
			SELECT quantity, avg_cost INTO v_qty, v_cost
			FROM stock_levels WHERE product_id = it.product_id AND warehouse_id = t.warehouse_id;
			v_qty := coalesce(v_qty, 0);
			v_cost := coalesce(nullif(v_cost, 0), (SELECT default_cost FROM products WHERE id = it.product_id));
			v_diff := it.counted_qty - v_qty;
			UPDATE transaction_items
			SET system_qty = v_qty, quantity = abs(v_diff), unit_cost = round(v_cost, 2)
			WHERE id = it.id;
			IF v_diff <> 0 THEN
				INSERT INTO stock_movements (product_id, warehouse_id, quantity, unit_cost, transaction_id, transaction_item_id)
				VALUES (it.product_id, t.warehouse_id, v_diff, v_cost, t.id, it.id);
			END IF;
		END IF;
	END LOOP;

	UPDATE transactions
	SET status = 'posted',
		posted_at = now(),
		approved_by = CASE WHEN t.status = 'pending' THEN p_actor_id ELSE approved_by END,
		approved_at = CASE WHEN t.status = 'pending' THEN now() ELSE approved_at END
	WHERE id = t.id;
END
$$;
