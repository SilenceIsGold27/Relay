
CREATE TABLE public.user_contacts (
    contactid uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid NOT NULL,
    contact_userid uuid NOT NULL,
    name varchar(100) NOT NULL,
    created_at timestamptz DEFAULT NOW() NOT NULL,

    CONSTRAINT user_contacts_pk PRIMARY KEY (contactid),

    CONSTRAINT user_contacts_owner_fk
        FOREIGN KEY (userid)
        REFERENCES public.users (userid)
        ON DELETE CASCADE,

    CONSTRAINT user_contacts_contact_fk
        FOREIGN KEY (contact_userid)
        REFERENCES public.users (userid)
        ON DELETE CASCADE,

    CONSTRAINT user_contacts_unique
        UNIQUE (userid, contact_userid),

    CONSTRAINT user_contacts_no_self
        CHECK (userid <> contact_userid),

    CONSTRAINT user_contacts_name_not_empty
        CHECK (length(btrim(name)) > 0)
);

CREATE INDEX user_contacts_contact_userid_idx
    ON public.user_contacts (contact_userid);
