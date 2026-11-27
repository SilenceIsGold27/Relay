CREATE TABLE public.user_sessions (
    token_hash text PRIMARY KEY,
    userid uuid NOT NULL REFERENCES public.users (userid) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
