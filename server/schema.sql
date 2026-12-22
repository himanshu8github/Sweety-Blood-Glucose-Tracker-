CREATE TABLE IF NOT EXISTS users (
 id serial PRIMARY KEY,
 name text NOT NULL,
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 expires timestamptz NOT NULL DEFAULT now() + interval '7 days'
);

CREATE TABLE IF NOT EXISTS readings (
 id serial PRIMARY KEY,
 user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 day date NOT NULL,
 slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 3),
 value integer NOT NULL CHECK (value BETWEEN 40 AND 600),
 UNIQUE(user_id, day, slot)
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'patient'
 CHECK (role IN ('patient','doctor'));
CREATE TABLE IF NOT EXISTS assignments (
 doctor_id integer REFERENCES users ON DELETE CASCADE,
 patient_id integer REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY (doctor_id,patient_id)
);
