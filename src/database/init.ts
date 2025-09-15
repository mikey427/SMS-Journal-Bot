import fs from "fs";
import path from "path";
import DatabaseConnection from "./connection";

export class DatabaseInitializer {
  private db: DatabaseConnection;

  constructor() {
    this.db = DatabaseConnection.getInstance();
  }

  public async initializeDatabase(): Promise<void> {
    try {
      console.log("Initializing database schema...");

      // Read and execute schema SQL
      const schemaPath = path.join(__dirname, "schema.sql");
      const schemaSql = fs.readFileSync(schemaPath, "utf8");

      // Split SQL statements and execute them
      const statements = schemaSql
        .split(";")
        .map((stmt) => stmt.trim())
        .filter((stmt) => stmt.length > 0);

      for (const statement of statements) {
        try {
          await this.db.query(statement);
        } catch (error) {
          console.error(
            "Error executing statement:",
            statement.substring(0, 100) + "...",
          );
          throw error;
        }
      }

      console.log("Database schema initialized successfully");
    } catch (error) {
      console.error("Failed to initialize database:", error);
      throw error;
    }
  }

  public async dropDatabase(): Promise<void> {
    try {
      console.log("Dropping database tables...");

      const dropStatements = [
        "DROP TABLE IF EXISTS weekly_summaries CASCADE",
        "DROP TABLE IF EXISTS journal_entries CASCADE",
        "DROP TABLE IF EXISTS messages CASCADE",
        "DROP TABLE IF EXISTS conversations CASCADE",
        "DROP TABLE IF EXISTS questions CASCADE",
        "DROP TABLE IF EXISTS question_categories CASCADE",
        "DROP TABLE IF EXISTS subscriptions CASCADE",
        "DROP TABLE IF EXISTS users CASCADE",
        "DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE",
      ];

      for (const statement of dropStatements) {
        await this.db.query(statement);
      }

      console.log("Database tables dropped successfully");
    } catch (error) {
      console.error("Failed to drop database:", error);
      throw error;
    }
  }

  public async resetDatabase(): Promise<void> {
    await this.dropDatabase();
    await this.initializeDatabase();
  }
}

// CLI utility for database operations
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];

  const initializer = new DatabaseInitializer();

  switch (command) {
    case "init":
      initializer
        .initializeDatabase()
        .then(() => {
          console.log("Database initialization completed");
          process.exit(0);
        })
        .catch((error) => {
          console.error("Database initialization failed:", error);
          process.exit(1);
        });
      break;

    case "drop":
      initializer
        .dropDatabase()
        .then(() => {
          console.log("Database drop completed");
          process.exit(0);
        })
        .catch((error) => {
          console.error("Database drop failed:", error);
          process.exit(1);
        });
      break;

    case "reset":
      initializer
        .resetDatabase()
        .then(() => {
          console.log("Database reset completed");
          process.exit(0);
        })
        .catch((error) => {
          console.error("Database reset failed:", error);
          process.exit(1);
        });
      break;

    default:
      console.log("Usage: ts-node src/database/init.ts [init|drop|reset]");
      process.exit(1);
  }
}
