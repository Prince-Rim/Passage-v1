# Passaged

A context-aware, self-learning alarm clock that dynamically adjusts your wake-up time using real-time traffic, weather, your calendar, and your actual door-to-door arrival habits.

## Project Structure

```text
passaged/
├── apps/
│   └── mobile/                 # Expo (Prebuild) React Native app (Phase 1 next)
├── packages/
│   └── shared/                 # Core deterministic wake math, habit learner & types
└── supabase/
    ├── migrations/             # Postgres schema (user_profiles, alarm_rules, logs)
    └── functions/              # Edge Functions (sync-alarm, run-checkpoint, log-arrival)
```

## Running Tests

```bash
npm test
```

## Next Steps

1. Set up **Supabase**, **Upstash QStash**, **Firebase (FCM)**, and **Google Cloud Routes API**.
2. Push `supabase/migrations/0001_init.sql` to your Supabase project.
3. Scaffold `apps/mobile` with Expo Prebuild (`npx create-expo-app`).
