#!/bin/bash

echo "Setting up PostgreSQL database for P2P File Share..."
echo
echo "Make sure PostgreSQL is installed and running on your system."
echo "Default connection: localhost:5432"
echo

echo "Running SQL setup script..."
psql -U postgres -f setup-postgres.sql

echo
echo "Database setup complete!"
echo
echo "You can now start the Spring Boot application with:"
echo "./gradlew bootRun"
echo
