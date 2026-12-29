ALTER TABLE "Recommendation"
 ADD CONSTRAINT "positive_cost" CHECK ("cost" > 0),
 ADD CONSTRAINT "bounded_budget" CHECK ("budget" BETWEEN 0 AND 10000000);

CREATE FUNCTION prevent_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Audit history is append-only';
END;
$$;
CREATE TRIGGER immutable_history BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditLog"
 FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_mutation();