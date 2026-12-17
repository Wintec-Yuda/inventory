-- Pin search_path so the stock functions can't be redirected to look-alike objects in another schema.
ALTER FUNCTION next_transaction_number(transaction_type) SET search_path = public, pg_temp;--> statement-breakpoint
ALTER FUNCTION post_transaction(uuid, uuid) SET search_path = public, pg_temp;
