-- public.users definition

-- Drop table

-- DROP TABLE public.users;

CREATE TABLE public.users (
	userid uuid DEFAULT gen_random_uuid() NOT NULL,
	email varchar(100) NOT NULL,
	firstname varchar(100) NOT NULL,
	lastname varchar(100) NOT NULL,
	"password" text NOT NULL,
	CONSTRAINT users_pk PRIMARY KEY (userid),
	CONSTRAINT users_unique UNIQUE (email)
);