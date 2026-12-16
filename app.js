import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

import { logger } from './middlewares/logger.js';
import { notFound } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';

import pagesRoutes from './routes/pages.routes.js';
import habitsRoutes from './routes/habits.routes.js';
import calculatorRoutes from './routes/calculator.routes.js';
import apiRoutes from './routes/api.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 1. Parsers and static assets
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 2. Request logger
app.use(logger);

// 3. Routes
app.use('/', pagesRoutes);
app.use('/habits', habitsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. Not found handler
app.use(notFound);

// 5. Central error handler
app.use(errorHandler);

export default app;
