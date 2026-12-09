process.env.TZ = "UTC";
process.env.NODE_ENV = "test";

if (!process.env.TEST_DATABASE_URL) {
  process.env.TEST_DATABASE_URL =
    "postgresql://ello:ello@127.0.0.1:5439/ello_test";
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
