-- Initialization script for PostgreSQL
-- This script is executed when the Docker container starts for the first time

-- Create extensions if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- The database and user are already created by the Docker environment variables
-- This script can be used for additional setup if needed

-- Set timezone
SET timezone = 'America/Sao_Paulo';

-- Grant all privileges to the agronexus_user
GRANT ALL PRIVILEGES ON DATABASE agronexus_db TO agronexus_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agronexus_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agronexus_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO agronexus_user;

-- Ensure the user can create tables
ALTER USER agronexus_user CREATEDB;

-- Insert a welcome log message
SELECT 'AgroNexus Database initialized successfully!' as message;
