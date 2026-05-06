require('dotenv').config();
const app = require('./src/app');

// Initialise DB (runs CREATE TABLE IF NOT EXISTS on import)
require('./src/db/database');

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
