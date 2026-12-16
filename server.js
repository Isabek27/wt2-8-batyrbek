import app from './app.js';

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Habit Tracker (Variant 8) listening on http://localhost:${PORT}`);
});
