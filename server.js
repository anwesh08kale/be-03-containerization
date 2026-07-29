require("dotenv").config();

const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const taskRepository = require("./taskRepository");

const app = express();
const PORT = process.env.PORT || 3000;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function hasValidSupabaseUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const supabase =
  hasValidSupabaseUrl(supabaseUrl) && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
        },
      })
    : null;

const supabaseAdmin =
  hasValidSupabaseUrl(supabaseUrl) && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: {
          persistSession: false,
        },
      })
    : null;

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Express Supabase Auth API",
      version: "1.0.0",
      description: "Beginner-friendly Express API using Supabase Auth.",
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },
  apis: ["./server.js"],
});

app.use(express.json());
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

function formatTask(task) {
  return {
    id: task.id,
    title: task.title,
    done: Boolean(task.done),
  };
}

function isValidId(id) {
  return Number.isInteger(id) && id > 0;
}

function isValidTitle(title) {
  return typeof title === "string" && title.trim() !== "";
}

function isValidEmailAndPassword(email, password) {
  return (
    typeof email === "string" &&
    email.trim() !== "" &&
    typeof password === "string" &&
    password.trim() !== ""
  );
}

function isSupabaseReady(res) {
  if (supabase) {
    return true;
  }

  res.status(400).json({
    message: "Supabase environment variables are missing",
  });
  return false;
}

// This middleware protects routes by checking the JWT with Supabase Auth.
async function authenticateUser(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Missing access token",
    });
  }

  if (!isSupabaseReady(res)) {
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Missing access token",
    });
  }

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }

  req.user = data.user;
  req.accessToken = token;
  next();
}

/**
 * @swagger
 * /auth/signup:
 *   post:
 *     summary: Create a new user with Supabase Auth
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: student@example.com
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       201:
 *         description: User created
 *       400:
 *         description: Invalid request
 */
app.post("/auth/signup", async (req, res) => {
  if (!isSupabaseReady(res)) {
    return;
  }

  const { email, password } = req.body;

  if (!isValidEmailAndPassword(email, password)) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
  });

  if (error) {
    return res.status(400).json({
      message: error.message,
    });
  }

  res.status(201).json({
    message: "Signup successful",
    user: data.user,
    accessToken: data.session ? data.session.access_token : null,
  });
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Log in with Supabase Auth
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: student@example.com
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Invalid request
 */
app.post("/auth/login", async (req, res) => {
  if (!isSupabaseReady(res)) {
    return;
  }

  const { email, password } = req.body;

  if (!isValidEmailAndPassword(email, password)) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return res.status(400).json({
      message: error.message,
    });
  }

  res.status(200).json({
    message: "Login successful",
    user: data.user,
    accessToken: data.session.access_token,
  });
});

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Log out by revoking the current Supabase session
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: Logout successful
 *       400:
 *         description: Supabase logout error
 *       401:
 *         description: Missing or invalid token
 */
app.post("/auth/logout", authenticateUser, async (req, res) => {
  if (!supabaseAdmin) {
    return res.status(400).json({
      message: "SUPABASE_SERVICE_ROLE_KEY is required for logout",
    });
  }

  // The service role key lets the server revoke this user's JWT session.
  const { error } = await supabaseAdmin.auth.admin.signOut(req.accessToken);

  if (error) {
    return res.status(400).json({
      message: error.message,
    });
  }

  res.status(204).send();
});

/**
 * @swagger
 * /public/info:
 *   get:
 *     summary: Public route that does not require login
 *     tags: [Public]
 *     responses:
 *       200:
 *         description: Public API information
 */
app.get("/public/info", (req, res) => {
  res.status(200).json({
    message: "This is public information. No token is needed.",
  });
});

/**
 * @swagger
 * /protected/profile:
 *   get:
 *     summary: View the logged-in user's profile
 *     tags: [Protected]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
 *       401:
 *         description: Missing or invalid token
 */
app.get("/protected/profile", authenticateUser, (req, res) => {
  res.status(200).json({
    message: "Profile loaded successfully",
    user: {
      id: req.user.id,
      email: req.user.email,
    },
  });
});

/**
 * @swagger
 * /protected/dashboard:
 *   get:
 *     summary: View a protected dashboard
 *     tags: [Protected]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 *       401:
 *         description: Missing or invalid token
 */
app.get("/protected/dashboard", authenticateUser, (req, res) => {
  res.status(200).json({
    message: "Welcome to your protected dashboard",
    userId: req.user.id,
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "Welcome to my first API",
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Server is running",
  });
});

app.get("/tasks", async (req, res, next) => {
  try {
    const tasks = await taskRepository.getAll();

    res.json(tasks.map(formatTask));
  } catch (error) {
    next(error);
  }
});

app.get("/tasks/:id", async (req, res, next) => {
  const id = Number(req.params.id);

  if (!isValidId(id)) {
    return res.status(400).json({
      message: "Invalid request",
    });
  }

  try {
    const task = await taskRepository.getById(id);

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    res.json(formatTask(task));
  } catch (error) {
    next(error);
  }
});

app.post("/tasks", async (req, res, next) => {
  const { title, done = false } = req.body;

  if (!isValidTitle(title) || typeof done !== "boolean") {
    return res.status(400).json({
      message: "Invalid request",
    });
  }

  try {
    const task = await taskRepository.create(title.trim(), done);
    res.status(201).json(formatTask(task));
  } catch (error) {
    next(error);
  }
});

app.put("/tasks/:id", async (req, res, next) => {
  const id = Number(req.params.id);
  const { title, done } = req.body;

  if (!isValidId(id)) {
    return res.status(400).json({
      message: "Invalid request",
    });
  }

  try {
    const task = await taskRepository.getById(id);

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const nextTitle = title === undefined ? task.title : title;
    const nextDone = done === undefined ? Boolean(task.done) : done;

    if (!isValidTitle(nextTitle) || typeof nextDone !== "boolean") {
      return res.status(400).json({
        message: "Invalid request",
      });
    }

    const updatedTask = await taskRepository.update(
      id,
      nextTitle.trim(),
      nextDone
    );

    res.json(formatTask(updatedTask));
  } catch (error) {
    next(error);
  }
});

app.delete("/tasks/:id", async (req, res, next) => {
  const id = Number(req.params.id);

  if (!isValidId(id)) {
    return res.status(400).json({
      message: "Invalid request",
    });
  }

  try {
    const wasDeleted = await taskRepository.remove(id);

    if (!wasDeleted) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    res.json({
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

// Return a simple error when PostgreSQL is unavailable instead of exposing internals.
app.use((error, req, res, next) => {
  console.error("Database error:", error.message);
  res.status(500).json({ message: "Database request failed" });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
