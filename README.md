# muggu

A muggu, kolam and rangoli drawing app: one new idea every day, in six languages.

```
npm install
npm run dev            # web app at http://localhost:3000
npm run lint           # type check
npm run android:sync   # build and copy into the Android project
```

- `src/config.js`: release switches. `COMMUNITY_ENABLED` must stay off until there is a backend.
- `src/v1/`: the Today, Gallery and save screens, and their wording in `strings.js`.
- `android/`: the Capacitor Android app. GitHub Actions builds it.
- `store/LAUNCH.md`: Play Store steps, form answers and launch plan.
- `design/`: original artwork, not shipped.
