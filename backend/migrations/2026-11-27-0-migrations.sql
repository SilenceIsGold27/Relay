CREATE TABLE public._migrations (
	id uuid NOT NULL,
	file_name varchar NOT NULL,
	date_applied timestamptz(3) DEFAULT NOW() NOT NULL,
	CONSTRAINT _migrations_file_name UNIQUE (file_name),
	CONSTRAINT _migrations_pk PRIMARY KEY (id)
);