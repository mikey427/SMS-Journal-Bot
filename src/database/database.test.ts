import DatabaseConnection from "./connection";
import { DatabaseInitializer } from "./init";
import { UserRepository, QuestionRepository } from "../models";

describe("Database Integration Tests", () => {
  let db: DatabaseConnection;
  let initializer: DatabaseInitializer;
  let userRepo: UserRepository;
  let questionRepo: QuestionRepository;

  beforeAll(async () => {
    db = DatabaseConnection.getInstance();
    initializer = new DatabaseInitializer();
    userRepo = new UserRepository();
    questionRepo = new QuestionRepository();

    // Test connection
    const isConnected = await db.testConnection();
    if (!isConnected) {
      throw new Error("Database connection failed");
    }
  });

  afterAll(async () => {
    await db.close();
  });

  describe("Database Connection", () => {
    it("should connect to database successfully", async () => {
      const result = await db.testConnection();
      expect(result).toBe(true);
    });

    it("should execute basic queries", async () => {
      const result = await db.query("SELECT 1 as test");
      expect(result.rows[0].test).toBe(1);
    });
  });

  describe("User Repository", () => {
    let testUserId: string;

    it("should create a new user", async () => {
      const userData = {
        phoneNumber: "+1234567890",
        preferences: {
          timeZone: "America/New_York",
          preferredTimeWindow: { start: "09:00", end: "21:00" },
          questionCategories: ["Daily Reflection"],
          followUpEnabled: true,
          emailSummaryEnabled: true,
        },
      };

      const user = await userRepo.create(userData);
      testUserId = user.id;

      expect(user.phoneNumber).toBe(userData.phoneNumber);
      expect(user.preferences.timeZone).toBe(userData.preferences.timeZone);
    });

    it("should find user by phone number", async () => {
      const user = await userRepo.findByPhoneNumber("+1234567890");
      expect(user).not.toBeNull();
      expect(user?.phoneNumber).toBe("+1234567890");
    });

    it("should update user preferences", async () => {
      const updatedPreferences = {
        timeZone: "America/Los_Angeles",
        followUpEnabled: false,
      };

      const updatedUser = await userRepo.updatePreferences(
        testUserId,
        updatedPreferences,
      );
      expect(updatedUser?.preferences.timeZone).toBe("America/Los_Angeles");
      expect(updatedUser?.preferences.followUpEnabled).toBe(false);
    });

    afterAll(async () => {
      if (testUserId) {
        await userRepo.delete(testUserId);
      }
    });
  });

  describe("Question Repository", () => {
    it("should find curated questions", async () => {
      const questions = await questionRepo.findCuratedQuestions(true);
      expect(questions.length).toBeGreaterThan(0);
      expect(questions[0].userId).toBeNull();
    });

    it("should get random question by category", async () => {
      const question = await questionRepo.getRandomQuestion(
        "test-user",
        ["Daily Reflection"],
        "daily",
      );
      expect(question).not.toBeNull();
      expect(question?.category).toBe("Daily Reflection");
    });
  });
});
