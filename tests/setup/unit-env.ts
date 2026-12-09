// Unit/component tests never touch a database; env() only needs a syntactically valid URL.
process.env.DATABASE_URL ??= "postgresql://unit:unit@localhost:1/unit";
process.env.LOG_LEVEL = "silent";
process.env.APP_URL = "http://localhost:3000";
