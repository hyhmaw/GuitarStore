
import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import {
  createHmac,
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { mkdir, writeFile, unlink } from 'fs/promises';
import nodemailer from "nodemailer";


const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);
const PUBLIC_URL = (
  process.env['PUBLIC_URL'] ?? `http://localhost:${PORT}`
).replace(/\/+$/, '');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PRODUCTS_DIR = path.join(__dirname, '../public/products');
const UPLOADS_DIR = path.join(PRODUCTS_DIR, 'uploads');

const pool = new Pool({
  connectionString: process.env['DATABASE_URL'],
});

const emailTransporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const AUTH_SECRET_ENV = process.env['AUTH_SECRET'];

if (!AUTH_SECRET_ENV) {
  throw new Error('AUTH_SECRET is not defined in .env');
}

const AUTH_SECRET: string = AUTH_SECRET_ENV;
const TOKEN_LIFETIME = 7 * 24 * 60 * 60;

type UserRole = 'administrator' | 'manager' | 'customer';

type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  managedCategoryId: number | null;
};

type TokenPayload = {
  userId: number;
  exp: number;
};

type AuthenticatedRequest = Request & {
  user?: AuthUser;
};

type ProductInput = {
  name?: unknown;
  description?: unknown;
  price?: unknown;
  stockQuantity?: unknown;
  isLimited?: unknown;
  specifications?: unknown;
};

const allowedOrigins = [
  'http://localhost:5173',
  ...(process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json({ limit: '10mb' }));

app.use('/images', express.static(PRODUCTS_DIR));

function createToken(userId: number): string {
  const payload: TokenPayload = {
    userId,
    exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url'
  );

  const signature = createHmac('sha256', AUTH_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encodedPayload, signature] = token.split('.');

    if (!encodedPayload || !signature) return null;

    const expectedSignature = createHmac('sha256', AUTH_SECRET)
      .update(encodedPayload)
      .digest();

    const actualSignature = Buffer.from(signature, 'base64url');

    if (
      actualSignature.length !== expectedSignature.length ||
      !timingSafeEqual(actualSignature, expectedSignature)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString()
    ) as TokenPayload;

    if (
      !Number.isInteger(payload.userId) ||
      !Number.isInteger(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function getTokenFromRequest(req: Request): string | null {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) return null;

  return authorization.slice(7);
}

async function getAuthenticatedUser(
  req: Request
): Promise<AuthUser | null> {
  const token = getTokenFromRequest(req);
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const tokenHash = createHash('sha256')
    .update(token)
    .digest('hex');

  const revoked = await pool.query(
    `SELECT 1
     FROM revoked_tokens
     WHERE token_hash = $1
       AND expires_at > NOW()`,
    [tokenHash]
  );

  if (revoked.rowCount) return null;

  const result = await pool.query<AuthUser>(
    `SELECT
       id,
       name,
       email,
       role,
       managed_category_id AS "managedCategoryId"
     FROM users
     WHERE id = $1`,
    [payload.userId]
  );

  return result.rows[0] ?? null;
}

async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({ message: 'Unauthorized.' });
      return;
    }

    (req as AuthenticatedRequest).user = user;
    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    res.status(500).json({ message: 'Authentication failed.' });
  }
}

function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthenticatedRequest).user;

    if (!user || !roles.includes(user.role)) {
      res.status(403).json({ message: 'You do not have permission.' });
      return;
    }

    next();
  };
}

function getUser(req: Request): AuthUser {
  return (req as AuthenticatedRequest).user!;
}

function parsePositiveId(
  value: string | string[] | undefined
): number | null {
  if (typeof value !== 'string') {
    return null;
  }

  const id = Number(value);

  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

type ProductResponseRow = Record<string, unknown> & {
  images?: string[] | null;
};

function productResponse(row: ProductResponseRow) {
  return {
    ...row,
    images: (row.images ?? []).map((url) =>
      url.startsWith('http') ? url : `${PUBLIC_URL}${url}`
    ),
  };
}

function validateProductInput(body: ProductInput) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description =
    typeof body.description === 'string' ? body.description.trim() : '';

  if (!name || !description) {
    return { error: 'Name and description are required.' };
  }

  if (
    typeof body.price !== 'number' ||
    !Number.isInteger(body.price) ||
    body.price < 0
  ) {
    return {
      error: 'Price must be a non-negative integer in kopecks.',
    };
  }

  if (
    typeof body.stockQuantity !== 'number' ||
    !Number.isInteger(body.stockQuantity) ||
    body.stockQuantity < 0
  ) {
    return {
      error: 'Stock quantity must be a non-negative integer.',
    };
  }

  const specifications =
    body.specifications !== null &&
    typeof body.specifications === 'object' &&
    !Array.isArray(body.specifications)
      ? body.specifications
      : null;

  return {
    value: {
      name,
      description,
      price: body.price,
      stockQuantity: body.stockQuantity,
      isLimited: body.isLimited === true,
      specifications,
    },
  };
}

// ======================================================
// HEALTH
// ======================================================

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'YŌJU GUITARS API',
  });
});

// ======================================================
// AUTH
// ======================================================

app.post('/auth/register', async (req, res) => {
  try {
    const name =
      typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';

    if (!name || !email || !password) {
      res.status(400).json({
        message: 'Name, email and password are required.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: 'Invalid email address.' });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query<AuthUser>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING
         id, name, email, role,
         managed_category_id AS "managedCategoryId"`,
      [name, email, passwordHash]
    );

    const user = result.rows[0];

    if (!user) {
      res.status(500).json({ message: 'Could not create user.' });
      return;
    }

    res.status(201).json({
      user,
      token: createToken(user.id),
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({
        message: 'An account with this email already exists.',
      });
      return;
    }

    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed.' });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({
        message: 'Email and password are required.',
      });
      return;
    }

    const result = await pool.query<
      AuthUser & { passwordHash: string }
    >(
      `SELECT
         id, name, email, role,
         managed_category_id AS "managedCategoryId",
         password_hash AS "passwordHash"
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    if (
      !user ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      res.status(401).json({
        message: 'Invalid email or password.',
      });
      return;
    }

    const safeUser = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  managedCategoryId: user.managedCategoryId,
};

    res.status(200).json({
      user: safeUser,
      token: createToken(user.id),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed.' });
  }
});


app.post("/auth/forgot-password", async (req, res) => {
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({
      message: "Please enter a valid email address.",
    });
    return;
  }

  try {
    const result = await pool.query<{
      id: number;
      name: string;
    }>(
      `SELECT id, name
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    // Не раскрываем, зарегистрирован ли такой email.
    if (!user) {
      res.status(200).json({
        message:
          "If an account with this email exists, a recovery link will be sent.",
      });
      return;
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(token);

    await pool.query(
      `DELETE FROM password_reset_tokens
       WHERE user_id = $1`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [user.id, tokenHash]
    );

    const frontendUrl =
      process.env.FRONTEND_URL || "http://localhost:5173";

    const resetLink =
      `${frontendUrl}/reset-password?token=${token}`;

    try {
      await emailTransporter.sendMail({
        from: `"YŌJŪ GUITARS" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Reset your YŌJŪ GUITARS password",

        text: `You requested a password reset.

Use this link to create a new password:
${resetLink}

This link expires in 30 minutes.

If you did not request this, you can ignore this email.`,

        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; color: #222;">
            <h1 style="font-weight: 400;">YŌJŪ GUITARS</h1>
            <h2>Password reset</h2>
            <p>We received a request to reset your password.</p>
            <p>Click the button below to create a new password.</p>
            <a href="${resetLink}"
               style="display: inline-block; padding: 14px 24px; background: #86791c; color: white; text-decoration: none;">
              RESET PASSWORD
            </a>
            <p>This link expires in 30 minutes.</p>
            <p>If you did not request this, you can safely ignore this email.</p>
          </div>
        `,
      });
    } catch (emailError) {
      await pool.query(
        `DELETE FROM password_reset_tokens
         WHERE token_hash = $1`,
        [tokenHash]
      );

      throw emailError;
    }

    res.status(200).json({
      message:
        "If an account with this email exists, a recovery link will be sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    res.status(500).json({
      message: "Could not process the recovery request.",
    });
  }
});


app.post("/auth/reset-password", async (req, res) => {
  const token =
    typeof req.body.token === "string" ? req.body.token : "";

  const password =
    typeof req.body.password === "string" ? req.body.password : "";

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    res.status(400).json({
      message: "Invalid or expired recovery link.",
    });
    return;
  }

  if (password.length < 8) {
    res.status(400).json({
      message: "Password must contain at least 8 characters.",
    });
    return;
  }

  let client;

  try {
    const tokenHash = hashResetToken(token);
    const passwordHash = await bcrypt.hash(password, 10);

    client = await pool.connect();

    await client.query("BEGIN");

    const result = await client.query<{ user_id: number }>(
      `SELECT user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );

    const resetRecord = result.rows[0];

    if (!resetRecord) {
      await client.query("ROLLBACK");

      res.status(400).json({
        message: "Invalid or expired recovery link.",
      });
      return;
    }

    await client.query(
      `UPDATE users
       SET password_hash = $1
       WHERE id = $2`,
      [passwordHash, resetRecord.user_id]
    );

    // Удаляем все токены восстановления пользователя.
    // Ссылка становится одноразовой.
    await client.query(
      `DELETE FROM password_reset_tokens
       WHERE user_id = $1`,
      [resetRecord.user_id]
    );

    await client.query("COMMIT");

    res.status(200).json({
      message: "Password has been successfully changed.",
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Reset password error:", error);

    res.status(500).json({
      message: "Could not reset password.",
    });
  } finally {
    client?.release();
  }
});

app.get('/auth/me', authenticate, (req, res) => {
  res.status(200).json({ user: getUser(req) });
});

app.post('/auth/logout', async (req, res) => {
  try {
    const token = getTokenFromRequest(req);

    if (!token) {
      res.status(401).json({
        message: 'Unauthorized.',
      });
      return;
    }

    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({
        message: 'Invalid or expired token.',
      });
      return;
    }

    const tokenHash = createHash('sha256')
      .update(token)
      .digest('hex');

    await pool.query(
      `INSERT INTO revoked_tokens (token_hash, expires_at)
       VALUES ($1, to_timestamp($2))
       ON CONFLICT (token_hash) DO NOTHING`,
      [tokenHash, payload.exp]
    );

    res.status(200).json({
      message: 'Logged out successfully.',
    });
  } catch (error) {
    console.error('Logout error:', error);

    res.status(500).json({
      message: 'Logout failed.',
    });
  }
});

// ======================================================
// PUBLIC PRODUCTS AND REVIEWS
// ======================================================

app.get('/products', async (req, res) => {
  try {
    const conditions: string[] = [];
    const values: unknown[] = [];

    const addCondition = (sql: string, value: unknown) => {
      values.push(value);
      conditions.push(sql.replace('?', `$${values.length}`));
    };

    const categoryId = Number(req.query.categoryId);
    if (req.query.categoryId && Number.isInteger(categoryId) && categoryId > 0) {
      addCondition('p.category_id = ?', categoryId);
    }

    const minPrice = Number(req.query.minPrice);
    if (req.query.minPrice !== undefined && Number.isFinite(minPrice)) {
      addCondition('p.price >= ?', minPrice);
    }

    const maxPrice = Number(req.query.maxPrice);
    if (req.query.maxPrice !== undefined && Number.isFinite(maxPrice)) {
      addCondition('p.price <= ?', maxPrice);
    }

    if (req.query.inStock === 'true') {
      conditions.push('p.stock_quantity > 0');
    } else if (req.query.inStock === 'false') {
      conditions.push('p.stock_quantity = 0');
    }

    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(p.name ILIKE $${values.length} OR p.description ILIKE $${values.length})`
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(2500, Math.max(1, Number(req.query.limit) || 2500));
    const offset = (page - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM products p
       ${where}`,
      values
    );

    const dataValues = [...values, limit, offset];

    const result = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.description,
         p.price,
         p.stock_quantity AS "stockQuantity",
         p.is_limited AS "isLimited",
         p.specifications,
         p.category_id AS "categoryId",
         p.created_at AS "createdAt",
         p.updated_at AS "updatedAt",
         jsonb_build_object(
           'id', c.id,
           'name', c.name
         ) AS category,
         COALESCE((
           SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.id)
           FROM product_images pi
           WHERE pi.product_id = p.id
         ), '[]'::jsonb) AS images,
         COALESCE((
           SELECT jsonb_agg(t.name ORDER BY t.name)
           FROM product_tags pt
           JOIN tags t ON t.id = pt.tag_id
           WHERE pt.product_id = p.id
         ), '[]'::jsonb) AS tags
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${where}
       ORDER BY p.id
       LIMIT $${dataValues.length - 1}
       OFFSET $${dataValues.length}`,
      dataValues
    );

    res.status(200).json({
      items: result.rows.map(productResponse),
      pagination: {
        page,
        limit,
        total: countResult.rows[0]?.total ?? 0,
        totalPages: Math.ceil(
          (countResult.rows[0]?.total ?? 0) / limit
        ),
      },
    });
  } catch (error) {
    console.error('Products error:', error);
    res.status(500).json({ message: 'Could not load products.' });
  }
});

app.get('/products/:id', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'Invalid product ID.' });
      return;
    }

    const result = await pool.query(
      `SELECT
         p.id, p.name, p.description, p.price,
         p.stock_quantity AS "stockQuantity",
         p.is_limited AS "isLimited",
         p.specifications,
         p.category_id AS "categoryId",
         p.created_at AS "createdAt",
         p.updated_at AS "updatedAt",
         jsonb_build_object('id', c.id, 'name', c.name) AS category,
         COALESCE((
           SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.id)
           FROM product_images pi WHERE pi.product_id = p.id
         ), '[]'::jsonb) AS images,
         COALESCE((
           SELECT jsonb_agg(t.name ORDER BY t.name)
           FROM product_tags pt
           JOIN tags t ON t.id = pt.tag_id
           WHERE pt.product_id = p.id
         ), '[]'::jsonb) AS tags
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = $1`,
      [id]
    );

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }

    res.json({ item: productResponse(result.rows[0]) });
  } catch (error) {
    console.error('Product details error:', error);
    res.status(500).json({ message: 'Could not load product.' });
  }
});

app.get('/products/:id/reviews', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ message: 'Invalid product ID.' });
      return;
    }

    const result = await pool.query(
      `SELECT
         r.id, r.rating, r.comment,
         r.created_at AS "createdAt",
         u.name AS "userName"
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = $1
         AND r.is_hidden = false
       ORDER BY r.created_at DESC`,
      [id]
    );

    res.json({ items: result.rows });
  } catch (error) {
    console.error('Reviews error:', error);
    res.status(500).json({ message: 'Could not load reviews.' });
  }
});

// ======================================================
// CUSTOMER: ORDERS AND REVIEWS
// ======================================================

app.get(
  '/customer/orders',
  authenticate,
  requireRoles('customer'),
  async (req, res) => {
    try {
      const user = getUser(req);

      const result = await pool.query(
        `SELECT
           o.id, o.status,
           o.delivery_address AS "deliveryAddress",
           o.total_price AS "totalPrice",
           o.created_at AS "createdAt",
           o.updated_at AS "updatedAt",
           COALESCE((
             SELECT jsonb_agg(jsonb_build_object(
               'id', oi.id,
               'productId', oi.product_id,
               'productName', oi.product_name,
               'quantity', oi.quantity,
               'priceAtPurchase', oi.price_at_purchase
             ) ORDER BY oi.id)
             FROM order_items oi
             WHERE oi.order_id = o.id
           ), '[]'::jsonb) AS items
         FROM orders o
         WHERE o.user_id = $1
         ORDER BY o.created_at DESC`,
        [user.id]
      );

      res.json({ items: result.rows });
    } catch (error) {
      console.error('Customer orders error:', error);
      res.status(500).json({ message: 'Could not load orders.' });
    }
  }
);


app.post(
  '/customer/orders',
  authenticate,
  requireRoles('customer'),
  async (req, res) => {
    let client;
    let userId: number | null = null;
    let idempotencyKey = '';

    try {
      const user = getUser(req);
      userId = user.id;

      client = await pool.connect();

      const deliveryAddress =
        typeof req.body.deliveryAddress === 'string'
          ? req.body.deliveryAddress.trim()
          : '';

      const headerKey = req.headers['idempotency-key'];

      idempotencyKey =
        typeof headerKey === 'string'
          ? headerKey.trim()
          : typeof req.body.idempotencyKey === 'string'
            ? req.body.idempotencyKey.trim()
            : '';

      if (!idempotencyKey) {
        idempotencyKey = randomUUID();
      }

      if (idempotencyKey.length > 200) {
        res.status(400).json({
          message: 'Invalid idempotency key.',
        });
        return;
      }

      const rawItems = req.body.items;

      if (!deliveryAddress) {
        res.status(400).json({
          message: 'Delivery address is required.',
        });
        return;
      }

      if (
        !Array.isArray(rawItems) ||
        rawItems.length === 0 ||
        rawItems.length > 50
      ) {
        res.status(400).json({
          message: 'Invalid order items.',
        });
        return;
      }

      const quantities = new Map<number, number>();

      for (const item of rawItems) {
        const productId = Number(item.productId);
        const quantity = Number(item.quantity);

        if (
          !Number.isInteger(productId) ||
          productId <= 0 ||
          !Number.isInteger(quantity) ||
          quantity <= 0 ||
          quantity > 100
        ) {
          res.status(400).json({
            message: 'Invalid product or quantity.',
          });
          return;
        }

        const totalQuantity =
          (quantities.get(productId) ?? 0) + quantity;

        if (totalQuantity > 100) {
          res.status(400).json({
            message: 'Invalid product quantity.',
          });
          return;
        }

        quantities.set(productId, totalQuantity);
      }

      await client.query('BEGIN');

      // Проверяем, не был ли заказ уже создан.
      const existing = await client.query(
        `SELECT id, user_id AS "userId"
         FROM orders
         WHERE idempotency_key = $1`,
        [idempotencyKey]
      );

      if (existing.rows[0]) {
        await client.query('ROLLBACK');

        if (Number(existing.rows[0].userId) !== user.id) {
          res.status(409).json({
            message: 'This idempotency key has already been used.',
          });
          return;
        }

        res.status(200).json({
          message: 'Order already exists.',
          orderId: existing.rows[0].id,
        });
        return;
      }

      let totalPrice = 0;

      const orderItems: {
        productId: number;
        productName: string;
        quantity: number;
        price: number;
      }[] = [];

      // Блокируем строки товаров на время оформления заказа.
      for (const [productId, quantity] of quantities) {
        const productResult = await client.query(
          `SELECT
             id,
             name,
             price,
             stock_quantity AS "stockQuantity"
           FROM products
           WHERE id = $1
           FOR UPDATE`,
          [productId]
        );

        const product = productResult.rows[0];

        if (!product) {
          throw new Error(`Product ${productId} was not found.`);
        }

        if (Number(product.stockQuantity) < quantity) {
          throw new Error(
            `Not enough stock for ${product.name}.`
          );
        }

        const price = Number(product.price);

        totalPrice += price * quantity;

        orderItems.push({
          productId,
          productName: product.name,
          quantity,
          price,
        });

        await client.query(
          `UPDATE products
           SET stock_quantity = stock_quantity - $1
           WHERE id = $2`,
          [quantity, productId]
        );
      }

      // Создаём заказ.
      const orderResult = await client.query(
        `INSERT INTO orders (
           user_id,
           status,
           delivery_address,
           total_price,
           idempotency_key
         )
         VALUES ($1, 'accepted', $2, $3, $4)
         RETURNING id`,
        [
          user.id,
          deliveryAddress,
          totalPrice,
          idempotencyKey,
        ]
      );

      const orderId = orderResult.rows[0].id;

      // Сохраняем товары и цены на момент покупки.
      for (const item of orderItems) {
        await client.query(
          `INSERT INTO order_items (
             order_id,
             product_id,
             product_name,
             quantity,
             price_at_purchase
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [
            orderId,
            item.productId,
            item.productName,
            item.quantity,
            item.price,
          ]
        );
      }

      await client.query('COMMIT');

      res.status(201).json({
        message: 'Order created successfully.',
        orderId,
        totalPrice,
        status: 'accepted',
      });
    } catch (error) {
      await client?.query('ROLLBACK');

      const pgError = error as {
        code?: string;
        message?: string;
      };

      // Два одинаковых запроса могли одновременно пройти
      // первоначальную проверку. Уникальный индекс остановит второй.
      if (pgError.code === '23505' && idempotencyKey) {
        try {
          const existing = await pool.query(
            `SELECT id, user_id AS "userId"
             FROM orders
             WHERE idempotency_key = $1`,
            [idempotencyKey]
          );

          if (existing.rows[0]) {
            if (
              userId === null ||
              Number(existing.rows[0].userId) !== userId
            ) {
              res.status(409).json({
                message: 'This idempotency key has already been used.',
              });
              return;
            }

            res.status(200).json({
              message: 'Order already exists.',
              orderId: existing.rows[0].id,
            });
            return;
          }
        } catch (lookupError) {
          console.error(
            'Idempotency lookup error:',
            lookupError
          );
        }
      }

      console.error('Create order error:', error);

      const message =
        error instanceof Error
          ? error.message
          : 'Could not create order.';

      if (message.startsWith('Not enough stock')) {
        res.status(409).json({ message });
        return;
      }

      if (message.startsWith('Product ') && message.endsWith(' was not found.')) {
        res.status(404).json({ message });
        return;
      }

      res.status(400).json({ message });
    } finally {
      client?.release();
    }
  }
);


app.patch(
  '/customer/orders/:id/cancel',
  authenticate,
  requireRoles('customer'),
  async (req, res) => {
    try {
      const user = getUser(req);
      const id = parsePositiveId(req.params.id);

      if (!id) {
        res.status(400).json({ message: 'Invalid order ID.' });
        return;
      }

      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const orderResult = await client.query(
          `SELECT id, status
           FROM orders
           WHERE id = $1 AND user_id = $2
           FOR UPDATE`,
          [id, user.id]
        );

        const order = orderResult.rows[0];

        if (!order) {
          await client.query('ROLLBACK');
          res.status(404).json({ message: 'Order not found.' });
          return;
        }

        if (!['accepted', 'packed', 'assembled'].includes(order.status)) {
          await client.query('ROLLBACK');
          res.status(409).json({
            message: 'This order can no longer be cancelled.',
          });
          return;
        }

        const items = await client.query(
          `SELECT product_id AS "productId", quantity
           FROM order_items
           WHERE order_id = $1`,
          [id]
        );

        for (const item of items.rows) {
          await client.query(
            `UPDATE products
             SET stock_quantity = stock_quantity + $1
             WHERE id = $2`,
            [item.quantity, item.productId]
          );
        }

        await client.query(
          `UPDATE orders
           SET status = 'cancelled', updated_at = now()
           WHERE id = $1`,
          [id]
        );

        await client.query('COMMIT');
        res.json({ message: 'Order cancelled successfully.' });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Cancel order error:', error);
      res.status(500).json({ message: 'Could not cancel order.' });
    }
  }
);

app.post(
  '/products/:id/reviews',
  authenticate,
  requireRoles('customer'),
  async (req, res) => {
    try {
      const user = getUser(req);
      const productId = parsePositiveId(req.params.id);
      const rating = Number(req.body.rating);
      const comment =
        typeof req.body.comment === 'string' ? req.body.comment.trim() : '';

      if (!productId) {
        res.status(400).json({ message: 'Invalid product ID.' });
        return;
      }

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ message: 'Rating must be from 1 to 5.' });
        return;
      }

      if (!comment) {
        res.status(400).json({ message: 'Review comment is required.' });
        return;
      }

      const purchase = await pool.query(
        `SELECT 1
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.user_id = $1
           AND oi.product_id = $2
           AND o.status = 'shipped'
         LIMIT 1`,
        [user.id, productId]
      );

      if (!purchase.rowCount) {
        res.status(403).json({
          message: 'You can review a product only after your order has been shipped.',
        });
        return;
      }

      const result = await pool.query(
        `INSERT INTO reviews (user_id, product_id, rating, comment)
         VALUES ($1, $2, $3, $4)
         RETURNING id, rating, comment, created_at AS "createdAt"`,
        [user.id, productId, rating, comment]
      );

      res.status(201).json({ item: result.rows[0] });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        res.status(409).json({
          message: 'You have already reviewed this product.',
        });
        return;
      }

      console.error('Create review error:', error);
      res.status(500).json({ message: 'Could not create review.' });
    }
  }
);

app.post(
  '/reviews/:id/report',
  authenticate,
  requireRoles('customer'),
  async (req, res) => {
    try {
      const user = getUser(req);
      const id = parsePositiveId(req.params.id);

      if (!id) {
        res.status(400).json({ message: 'Invalid review ID.' });
        return;
      }

      const result = await pool.query(
        `UPDATE reviews
         SET has_complaint = true
         WHERE id = $1 AND user_id <> $2
         RETURNING id`,
        [id, user.id]
      );

      if (!result.rowCount) {
        res.status(404).json({ message: 'Review not found.' });
        return;
      }

      res.json({ message: 'Review reported successfully.' });
    } catch (error) {
      console.error('Report review error:', error);
      res.status(500).json({ message: 'Could not report review.' });
    }
  }
);

// ======================================================
// MANAGER: PRODUCTS
// ======================================================

app.use('/manager', authenticate, requireRoles('manager'));

app.get('/manager/products', async (req, res) => {
  try {
    const user = getUser(req);

    if (!user.managedCategoryId) {
      res.status(403).json({ message: 'No category assigned to manager.' });
      return;
    }

    const result = await pool.query(
      `SELECT
         p.id, p.name, p.description, p.price,
         p.stock_quantity AS "stockQuantity",
         p.is_limited AS "isLimited",
         p.specifications,
         p.category_id AS "categoryId",
         p.created_at AS "createdAt",
         p.updated_at AS "updatedAt",
         jsonb_build_object('id', c.id, 'name', c.name) AS category,
         COALESCE((
           SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.id)
           FROM product_images pi WHERE pi.product_id = p.id
         ), '[]'::jsonb) AS images
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.category_id = $1
       ORDER BY p.created_at DESC`,
      [user.managedCategoryId]
    );

    res.json({ items: result.rows.map(productResponse) });
  } catch (error) {
    console.error('Manager products error:', error);
    res.status(500).json({ message: 'Could not load manager products.' });
  }
});

app.post('/manager/products', async (req, res) => {
  const user = getUser(req);

  try {
    if (!user.managedCategoryId) {
      res.status(403).json({ message: 'No category assigned to manager.' });
      return;
    }

    const validation = validateProductInput(req.body as ProductInput);

    if ('error' in validation) {
      res.status(400).json({ message: validation.error });
      return;
    }

    const product = validation.value;

    const result = await pool.query(
      `INSERT INTO products (
         name, description, price, stock_quantity,
         is_limited, specifications, category_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        product.name,
        product.description,
        product.price,
        product.stockQuantity,
        product.isLimited,
        product.specifications,
        user.managedCategoryId,
      ]
    );

    res.status(201).json({
      message: 'Product created successfully.',
      id: result.rows[0].id,
    });
  } catch (error) {
    console.error('Create manager product error:', error);
    res.status(500).json({ message: 'Could not create product.' });
  }
});

app.put('/manager/products/:id', async (req, res) => {
  const user = getUser(req);

  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'Invalid product ID.' });
      return;
    }

    if (!user.managedCategoryId) {
      res.status(403).json({ message: 'No category assigned to manager.' });
      return;
    }

    const validation = validateProductInput(req.body as ProductInput);

    if ('error' in validation) {
      res.status(400).json({ message: validation.error });
      return;
    }

    const product = validation.value;

    const result = await pool.query(
      `UPDATE products
       SET
         name = $1,
         description = $2,
         price = $3,
         stock_quantity = $4,
         is_limited = $5,
         specifications = $6,
         updated_at = now()
       WHERE id = $7 AND category_id = $8
       RETURNING id`,
      [
        product.name,
        product.description,
        product.price,
        product.stockQuantity,
        product.isLimited,
        product.specifications,
        id,
        user.managedCategoryId,
      ]
    );

    if (!result.rowCount) {
      res.status(404).json({
        message: 'Product not found in your assigned category.',
      });
      return;
    }

    res.json({ message: 'Product updated successfully.' });
  } catch (error) {
    console.error('Update manager product error:', error);
    res.status(500).json({ message: 'Could not update product.' });
  }
});

app.delete('/manager/products/:id', async (req, res) => {
  const user = getUser(req);

  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'Invalid product ID.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM products
       WHERE id = $1 AND category_id = $2
       RETURNING id`,
      [id, user.managedCategoryId]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }

    res.json({ message: 'Product deleted successfully.' });
  } catch (error) {
    console.error('Delete manager product error:', error);

    res.status(409).json({
      message: 'This product cannot be deleted because it is used in orders or reviews.',
    });
  }
});

// Upload image: JSON body { fileName, mimeType, data }.
// "data" is Base64, optionally prefixed with a data URL.
app.post('/manager/products/:id/images', async (req, res) => {
  const user = getUser(req);

  try {
    const productId = parsePositiveId(req.params.id);

    if (!productId || !user.managedCategoryId) {
      res.status(400).json({ message: 'Invalid product or manager category.' });
      return;
    }

    const productResult = await pool.query(
      `SELECT id FROM products
       WHERE id = $1 AND category_id = $2`,
      [productId, user.managedCategoryId]
    );

    if (!productResult.rowCount) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }

    const mimeType = String(req.body.mimeType ?? '');
    const fileName = String(req.body.fileName ?? 'image');
    let base64 = String(req.body.data ?? '');

    const allowedTypes: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };

    if (!allowedTypes[mimeType]) {
      res.status(400).json({ message: 'Unsupported image format.' });
      return;
    }

    if (base64.startsWith('data:')) {
      base64 = base64.split(',')[1] ?? '';
    }

    if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
      res.status(400).json({ message: 'Invalid image data.' });
      return;
    }

    const buffer = Buffer.from(base64, 'base64');

    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({
        message: 'Image must be smaller than 5 MB.',
      });
      return;
    }

    const safeName = path
      .basename(fileName)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 50);

    const storedName = `${productId}-${randomUUID()}-${safeName}${allowedTypes[mimeType]}`;

    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, storedName), buffer, {
      flag: 'wx',
    });

    const imageUrl = `/images/uploads/${storedName}`;

    const imageResult = await pool.query(
      `INSERT INTO product_images (product_id, image_url, sort_order)
       VALUES (
         $1,
         $2,
         COALESCE((
           SELECT MAX(sort_order) + 1
           FROM product_images
           WHERE product_id = $1
         ), 0)
       )
       RETURNING id, image_url AS "imageUrl", sort_order AS "sortOrder"`,
      [productId, imageUrl]
    );

    res.status(201).json({
      message: 'Image uploaded successfully.',
      item: {
        ...imageResult.rows[0],
        imageUrl: `${PUBLIC_URL}${imageUrl}`,
      },
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ message: 'Could not upload image.' });
  }
});

app.delete('/manager/products/:productId/images/:imageId', async (req, res) => {
  const user = getUser(req);

  try {
    const productId = parsePositiveId(req.params.productId);
    const imageId = parsePositiveId(req.params.imageId);

    if (!productId || !imageId) {
      res.status(400).json({ message: 'Invalid product or image ID.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM product_images pi
       USING products p
       WHERE pi.id = $1
         AND pi.product_id = $2
         AND p.id = pi.product_id
         AND p.category_id = $3
       RETURNING pi.image_url AS "imageUrl"`,
      [imageId, productId, user.managedCategoryId]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Image not found.' });
      return;
    }

    const imageUrl = result.rows[0].imageUrl as string;

    if (imageUrl.startsWith('/images/uploads/')) {
      const filePath = path.join(
        UPLOADS_DIR,
        path.basename(imageUrl)
      );

      await unlink(filePath).catch(() => undefined);
    }

    res.json({ message: 'Image deleted successfully.' });
  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({ message: 'Could not delete image.' });
  }
});

// ======================================================
// MANAGER: ORDERS
// ======================================================

app.get('/manager/orders', async (req, res) => {
  try {
    const user = getUser(req);

    if (!user.managedCategoryId) {
      res.status(403).json({ message: 'No category assigned to manager.' });
      return;
    }

    const result = await pool.query(
      `SELECT
         o.id,
         o.status,
         o.delivery_address AS "deliveryAddress",
         o.total_price AS "totalPrice",
         o.created_at AS "createdAt",
         u.name AS "customerName",
         u.email AS "customerEmail",
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
             'id', oi.id,
             'productId', p.id,
             'productName', oi.product_name,
             'quantity', oi.quantity,
             'priceAtPurchase', oi.price_at_purchase
           ) ORDER BY oi.id)
           FROM order_items oi
           JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = o.id
             AND p.category_id = $1
         ), '[]'::jsonb) AS items
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE EXISTS (
         SELECT 1
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = o.id
           AND p.category_id = $1
       )
       ORDER BY o.created_at DESC`,
      [user.managedCategoryId]
    );

    res.json({ items: result.rows });
  } catch (error) {
    console.error('Manager orders error:', error);
    res.status(500).json({ message: 'Could not load orders.' });
  }
});

app.patch('/manager/orders/:id/status', async (req, res) => {
  const user = getUser(req);

  try {
    const id = parsePositiveId(req.params.id);
    const newStatus = req.body.status;

    if (!id) {
      res.status(400).json({ message: 'Invalid order ID.' });
      return;
    }

    if (!['packed', 'shipped'].includes(newStatus)) {
      res.status(400).json({
        message: 'Allowed statuses are packed and shipped.',
      });
      return;
    }

    const orderResult = await pool.query(
      `SELECT o.id, o.status
       FROM orders o
       WHERE o.id = $1
         AND EXISTS (
           SELECT 1
           FROM order_items oi
           JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = o.id
             AND p.category_id = $2
         )`,
      [id, user.managedCategoryId]
    );

    const order = orderResult.rows[0];

    if (!order) {
      res.status(404).json({ message: 'Order not found for your category.' });
      return;
    }

    const currentStatus =
      order.status === 'assembled' ? 'packed' : order.status;

    const allowed =
      (currentStatus === 'accepted' && newStatus === 'packed') ||
      (currentStatus === 'packed' && newStatus === 'shipped');

    if (!allowed) {
      res.status(409).json({
        message: `Cannot change order status from ${currentStatus} to ${newStatus}.`,
      });
      return;
    }

    await pool.query(
      `UPDATE orders
       SET status = $1, updated_at = now()
       WHERE id = $2`,
      [newStatus, id]
    );

    res.json({
      message: 'Order status updated successfully.',
      status: newStatus,
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Could not update order status.' });
  }
});

// ======================================================
// MANAGER: REPORTED REVIEWS
// ======================================================

app.get('/manager/reviews/reported', async (req, res) => {
  try {
    const user = getUser(req);

    const result = await pool.query(
      `SELECT
         r.id,
         r.rating,
         r.comment,
         r.has_complaint AS "hasComplaint",
         r.is_hidden AS "isHidden",
         r.created_at AS "createdAt",
         u.name AS "customerName",
         p.id AS "productId",
         p.name AS "productName"
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN products p ON p.id = r.product_id
       WHERE p.category_id = $1
         AND r.has_complaint = true
       ORDER BY r.created_at DESC`,
      [user.managedCategoryId]
    );

    res.json({ items: result.rows });
  } catch (error) {
    console.error('Reported reviews error:', error);
    res.status(500).json({ message: 'Could not load reported reviews.' });
  }
});

app.patch('/manager/reviews/:id/hide', async (req, res) => {
  const user = getUser(req);

  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'Invalid review ID.' });
      return;
    }

    const result = await pool.query(
      `UPDATE reviews r
       SET is_hidden = true
       FROM products p
       WHERE r.id = $1
         AND r.product_id = p.id
         AND p.category_id = $2
       RETURNING r.id`,
      [id, user.managedCategoryId]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Review not found in your category.' });
      return;
    }

    res.json({ message: 'Review hidden successfully.' });
  } catch (error) {
    console.error('Hide review error:', error);
    res.status(500).json({ message: 'Could not hide review.' });
  }
});

// ======================================================
// ADMIN: CATEGORIES
// ======================================================

app.use('/admin', authenticate, requireRoles('administrator'));

app.get('/admin/categories', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         c.id, c.name,
         COUNT(DISTINCT p.id)::int AS "productCount",
         COUNT(DISTINCT u.id)::int AS "managerCount"
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       LEFT JOIN users u ON u.managed_category_id = c.id AND u.role = 'manager'
       GROUP BY c.id
       ORDER BY c.id`
    );

    res.json({ items: result.rows });
  } catch (error) {
    console.error('Admin categories error:', error);
    res.status(500).json({ message: 'Could not load categories.' });
  }
});

app.post('/admin/categories', async (req, res) => {
  try {
    const name =
      typeof req.body.name === 'string' ? req.body.name.trim() : '';

    if (!name) {
      res.status(400).json({ message: 'Category name is required.' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO categories (name)
       VALUES ($1)
       RETURNING id, name`,
      [name]
    );

    res.status(201).json({ item: result.rows[0] });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ message: 'Category already exists.' });
      return;
    }

    console.error('Create category error:', error);
    res.status(500).json({ message: 'Could not create category.' });
  }
});

app.patch('/admin/categories/:id', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    const name =
      typeof req.body.name === 'string' ? req.body.name.trim() : '';

    if (!id || !name) {
      res.status(400).json({ message: 'Valid ID and name are required.' });
      return;
    }

    const result = await pool.query(
      `UPDATE categories
       SET name = $1
       WHERE id = $2
       RETURNING id, name`,
      [name, id]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Category not found.' });
      return;
    }

    res.json({ item: result.rows[0] });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ message: 'Category name already exists.' });
      return;
    }

    console.error('Update category error:', error);
    res.status(500).json({ message: 'Could not update category.' });
  }
});

app.delete('/admin/categories/:id', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'Invalid category ID.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM categories
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Category not found.' });
      return;
    }

    res.json({ message: 'Category deleted successfully.' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(409).json({
      message: 'Cannot delete a category that still has products or managers.',
    });
  }
});

// ======================================================
// ADMIN: MANAGERS
// ======================================================

app.get('/admin/managers', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id, u.name, u.email,
         u.managed_category_id AS "managedCategoryId",
         c.name AS "categoryName",
         u.created_at AS "createdAt"
       FROM users u
       LEFT JOIN categories c ON c.id = u.managed_category_id
       WHERE u.role = 'manager'
       ORDER BY u.id`
    );

    res.json({ items: result.rows });
  } catch (error) {
    console.error('Admin managers error:', error);
    res.status(500).json({ message: 'Could not load managers.' });
  }
});

app.post('/admin/managers', async (req, res) => {
  try {
    const name =
      typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';
    const categoryId = Number(req.body.categoryId);

    if (
      !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 8 ||
      !Number.isInteger(categoryId) ||
      categoryId <= 0
    ) {
      res.status(400).json({
        message: 'Provide a name, valid email, password (8+ characters) and category.',
      });
      return;
    }

    const category = await pool.query(
      'SELECT id FROM categories WHERE id = $1',
      [categoryId]
    );

    if (!category.rowCount) {
      res.status(404).json({ message: 'Category not found.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (
         name, email, password_hash, role, managed_category_id
       )
       VALUES ($1, $2, $3, 'manager', $4)
       RETURNING id, name, email, managed_category_id AS "managedCategoryId"`,
      [name, email, passwordHash, categoryId]
    );

    res.status(201).json({ item: result.rows[0] });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({
        message: 'An account with this email already exists.',
      });
      return;
    }

    console.error('Create manager error:', error);
    res.status(500).json({ message: 'Could not create manager.' });
  }
});

app.patch('/admin/managers/:id', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    const name =
      typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const categoryId = Number(req.body.categoryId);
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';

    if (
      !id ||
      !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !Number.isInteger(categoryId) ||
      categoryId <= 0 ||
      (password && password.length < 8)
    ) {
      res.status(400).json({ message: 'Invalid manager data.' });
      return;
    }

    const category = await pool.query(
      'SELECT id FROM categories WHERE id = $1',
      [categoryId]
    );

    if (!category.rowCount) {
      res.status(404).json({ message: 'Category not found.' });
      return;
    }

    const passwordHash = password
      ? await bcrypt.hash(password, 10)
      : null;

    const result = await pool.query(
      `UPDATE users
       SET
         name = $1,
         email = $2,
         managed_category_id = $3,
         password_hash = COALESCE($4, password_hash)
       WHERE id = $5 AND role = 'manager'
       RETURNING id, name, email, managed_category_id AS "managedCategoryId"`,
      [name, email, categoryId, passwordHash, id]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Manager not found.' });
      return;
    }

    res.json({ item: result.rows[0] });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      res.status(409).json({ message: 'Email is already in use.' });
      return;
    }

    console.error('Update manager error:', error);
    res.status(500).json({ message: 'Could not update manager.' });
  }
});

app.delete('/admin/managers/:id', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      res.status(400).json({ message: 'Invalid manager ID.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM users
       WHERE id = $1 AND role = 'manager'
       RETURNING id`,
      [id]
    );

    if (!result.rowCount) {
      res.status(404).json({ message: 'Manager not found.' });
      return;
    }

    res.json({ message: 'Manager deleted successfully.' });
  } catch (error) {
    console.error('Delete manager error:', error);
    res.status(409).json({
      message: 'This manager cannot be deleted.',
    });
  }
});

// ======================================================
// ADMIN: SALES REPORT
// One SQL query for summary and daily breakdown.
// ======================================================

app.get('/admin/reports/sales', async (req, res) => {
  try {
    const from =
      typeof req.query.from === 'string' ? req.query.from : '';
    const to =
      typeof req.query.to === 'string' ? req.query.to : '';

    if (!isValidDate(from) || !isValidDate(to) || from > to) {
      res.status(400).json({
        message: 'Provide valid from and to dates (YYYY-MM-DD).',
      });
      return;
    }

    const result = await pool.query(
      `WITH filtered_orders AS (
         SELECT id, created_at, total_price
         FROM orders
         WHERE status = 'shipped'
           AND created_at >= $1::date
           AND created_at < ($2::date + INTERVAL '1 day')
       ),
       daily AS (
         SELECT
           created_at::date AS day,
           COUNT(*)::int AS orders,
           COALESCE(SUM(total_price), 0)::bigint AS revenue
         FROM filtered_orders
         GROUP BY created_at::date
       )
       SELECT
         COUNT(*)::int AS "ordersCount",
         COALESCE(SUM(total_price), 0)::bigint AS "totalRevenue",
         COALESCE((
           SELECT jsonb_agg(
             jsonb_build_object(
               'date', day,
               'orders', orders,
               'revenue', revenue
             )
             ORDER BY day
           )
           FROM daily
         ), '[]'::jsonb) AS daily
       FROM filtered_orders`,
      [from, to]
    );

    res.json({
      from,
      to,
      ...(result.rows[0] ?? {
        ordersCount: 0,
        totalRevenue: 0,
        daily: [],
      }),
    });
  } catch (error) {
    console.error('Sales report error:', error);
    res.status(500).json({ message: 'Could not generate sales report.' });
  }
});

// ======================================================
// START SERVER
// ======================================================

app.listen(PORT, () => {
  console.log(`YŌJU GUITARS API is running on http://localhost:${PORT}`);
});
