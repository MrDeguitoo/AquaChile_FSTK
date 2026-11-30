#!/bin/bash
# Create test database for Vitest
# This runs automatically when the postgres container starts

set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE DATABASE aquachile_test;
    GRANT ALL PRIVILEGES ON DATABASE aquachile_test TO postgres;
EOSQL

echo "✅ Test database 'aquachile_test' created"