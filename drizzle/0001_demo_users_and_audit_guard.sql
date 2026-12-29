-- Demo users. A real deployment would create these from the university's single sign-on.
INSERT INTO "users" ("id", "name", "email", "title", "role") VALUES
	('priya', 'Priya Nair', 'priya.nair@example.edu', 'Enrollment marketing manager', 'marketing'),
	('sam', 'Sam Whitfield', 'sam.whitfield@example.edu', 'Marketing coordinator', 'marketing'),
	('elena', 'Elena Torres', 'elena.torres@example.edu', 'Admissions advisor', 'advisor')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- The audit log is append-only. Not even the application can rewrite it.
CREATE FUNCTION reject_audit_change() RETURNS trigger AS $$
BEGIN
	RAISE EXCEPTION 'audit_events is append-only';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_events_append_only
	BEFORE UPDATE OR DELETE ON "audit_events"
	FOR EACH ROW EXECUTE FUNCTION reject_audit_change();
