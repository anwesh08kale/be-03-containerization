# Express API with Supabase Auth and PostgreSQL

This is the existing beginner-friendly Express authentication and task API. Its routes, validation, Supabase authentication, and Swagger documentation are unchanged; task data is now stored in PostgreSQL instead of SQLite.

## Project setup

Requirements: Docker Desktop and Docker Compose. For running outside Docker, also install Node.js and npm.

1. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env`. Set a secure `DB_PASSWORD` and add the three Supabase values if you want to use the authentication routes. The public task routes work without Supabase values.

3. Start both services:

   ```bash
   docker compose up --build
   ```

The API is available at `http://localhost:3000` and Swagger documentation is at `http://localhost:3000/api-docs`.

To stop the containers while keeping database data:

```bash
docker compose down
```

To also remove all PostgreSQL data and start fresh, run `docker compose down -v`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | Host port for the Express API. |
| `DB_NAME` | PostgreSQL database name. |
| `DB_USER` | PostgreSQL user name. |
| `DB_PASSWORD` | PostgreSQL password. Keep this private. |
| `DB_HOST` | `localhost` for local Node.js; Docker Compose uses `db` automatically. |
| `DB_PORT` | PostgreSQL port, normally `5432`. |
| `SUPABASE_URL` | Existing Supabase project URL for auth. |
| `SUPABASE_ANON_KEY` | Existing Supabase anonymous key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase key used for logout. |

`.env` is ignored by Git. `.env.example` is a safe template with placeholders.

## PostgreSQL and persistence

`init.sql` creates the `tasks` table and adds the three original sample tasks when Docker initializes a new database volume. `taskRepository.js` contains the parameterized PostgreSQL queries used by the existing task routes.

Docker Compose uses the named `postgres_data` volume. To test persistence:

1. Create a task:

   ```bash
   curl -X POST http://localhost:3000/tasks \
     -H "Content-Type: application/json" \
     -d '{"title":"Persistence check","done":false}'
   ```

2. Stop and start the stack without `-v`:

   ```bash
   docker compose down
   docker compose up
   ```

3. Verify the task is still there:

   ```bash
   curl http://localhost:3000/tasks
   ```

The task remains because `postgres_data` survives container restarts and `docker compose down`.

## Project structure

```text
.
├── Dockerfile              # Express application image
├── docker-compose.yml      # Express + PostgreSQL services and persistent volume
├── init.sql                # Database schema and initial tasks
├── taskRepository.js       # PostgreSQL task data-access layer
├── server.js               # Existing Express routes, auth, and middleware
├── .env.example            # Environment-variable template
├── .env                    # Local credentials (ignored by Git)
└── package.json            # Node.js scripts and dependencies
```

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Welcome message |
| `GET` | `/health` | Health status |
| `GET`, `POST` | `/tasks` | List or create tasks |
| `GET`, `PUT`, `DELETE` | `/tasks/:id` | Read, update, or delete a task |
| `POST` | `/auth/signup` | Create a Supabase user |
| `POST` | `/auth/login` | Log in and receive a JWT |
| `POST` | `/auth/logout` | Revoke the current session |
| `GET` | `/public/info` | Public information |
| `GET` | `/protected/profile` | JWT-protected profile |
| `GET` | `/protected/dashboard` | JWT-protected dashboard |
