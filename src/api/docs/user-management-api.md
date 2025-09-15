# User Management API Documentation

## Overview

The User Management API provides endpoints for user registration, phone verification, profile management, and preference settings for the SMS Journaling Bot.

## Base URL

```
/api/users
```

## Endpoints

### 1. User Registration

**POST** `/register`

Register a new user with phone number verification.

**Request Body:**

```json
{
  "phoneNumber": "+1234567890"
}
```

**Response (201):**

```json
{
  "message": "User registered successfully. Verification SMS sent.",
  "userId": "123e4567-e89b-12d3-a456-426614174000"
}
```

**Error Responses:**

- `400`: Invalid phone number format
- `409`: User already exists

### 2. Phone Number Verification

**POST** `/verify`

Verify phone number with SMS code.

**Request Body:**

```json
{
  "phoneNumber": "+1234567890",
  "verificationCode": "123456"
}
```

**Response (200):**

```json
{
  "message": "Phone number verified successfully",
  "user": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "phoneNumber": "+1234567890",
    "preferences": { ... },
    "aiPersonality": { ... }
  }
}
```

**Error Responses:**

- `400`: Invalid verification code or missing fields
- `404`: User not found

### 3. Get User Profile

**GET** `/:userId`

Get user profile with subscription information.

**Response (200):**

```json
{
  "user": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "phoneNumber": "+1234567890",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "preferences": {
      "timeZone": "America/New_York",
      "preferredTimeWindow": { "start": "09:00", "end": "21:00" },
      "questionCategories": ["Daily Reflection", "Gratitude"],
      "followUpEnabled": true,
      "emailSummaryEnabled": true
    },
    "aiPersonality": {
      "conversationalDepth": 5,
      "responseLength": "medium",
      "followUpFrequency": 5,
      "emotionalSensitivity": 5,
      "conversationStyle": "conversational"
    },
    "subscription": { ... }
  }
}
```

**Error Responses:**

- `400`: Invalid user ID format
- `404`: User not found

### 4. Update User Preferences

**PUT** `/:userId/preferences`

Update user preferences for time windows, categories, and settings.

**Request Body:**

```json
{
  "timeZone": "America/Los_Angeles",
  "preferredTimeWindow": { "start": "10:00", "end": "22:00" },
  "questionCategories": ["Personal Growth", "Health & Wellness"],
  "followUpEnabled": false,
  "emailSummaryEnabled": true
}
```

**Response (200):**

```json
{
  "message": "Preferences updated successfully",
  "preferences": { ... }
}
```

**Error Responses:**

- `400`: Invalid user ID format or validation errors
- `404`: User not found

### 5. Update AI Personality

**PUT** `/:userId/ai-personality`

Update AI personality settings for conversation behavior.

**Request Body:**

```json
{
  "conversationalDepth": 8,
  "responseLength": "long",
  "followUpFrequency": 3,
  "emotionalSensitivity": 7,
  "conversationStyle": "probing"
}
```

**Response (200):**

```json
{
  "message": "AI personality updated successfully",
  "aiPersonality": { ... }
}
```

**Error Responses:**

- `400`: Invalid user ID format or validation errors
- `404`: User not found

### 6. Get Question Categories

**GET** `/question-categories`

Get available question categories for user selection.

**Response (200):**

```json
{
  "categories": [
    "Personal Growth",
    "Relationships",
    "Work & Career",
    "Health & Wellness",
    "Hobbies & Interests",
    "Gratitude",
    "Goals & Dreams",
    "Daily Reflection"
  ]
}
```

## Validation Rules

### Phone Number Format

- Must be in E.164 format (e.g., +1234567890)
- Must start with + followed by country code
- Cannot start with +0

### User ID Format

- Must be a valid UUID v4 format
- Example: 123e4567-e89b-12d3-a456-426614174000

### Time Format

- Must be in HH:MM format (24-hour)
- Example: "09:00", "21:30"

### AI Personality Ranges

- `conversationalDepth`: 1-10 (integer)
- `followUpFrequency`: 1-10 (integer)
- `emotionalSensitivity`: 1-10 (integer)
- `responseLength`: "short" | "medium" | "long"
- `conversationStyle`: "questionnaire" | "conversational" | "probing"

## Error Handling

All endpoints return consistent error responses:

```json
{
  "error": "Error message description"
}
```

Common HTTP status codes:

- `200`: Success
- `201`: Created
- `400`: Bad Request (validation errors)
- `404`: Not Found
- `409`: Conflict (duplicate resource)
- `500`: Internal Server Error
