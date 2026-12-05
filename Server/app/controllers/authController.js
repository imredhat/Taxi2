const pool = require('../models/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'pooyesh_taxi_jwt_secret_2026';
const JWT_EXPIRES = '24h';

// Logout controller
exports.logout = async (req, res) => {
  // For JWT, logout is handled client-side by removing token
  // This endpoint exists for future use (e.g., token blacklist)
  return res.json({ message: 'Logged out successfully' })
}

// Session check controller — returns current user if valid
exports.checkSession = async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }
    const token = authHeader.slice(7)
    const decoded = jwt.verify(token, JWT_SECRET)

    // Verify user still exists and is active
    const result = await pool.query(
      'SELECT id, role, first_name, last_name, phone, email, is_active, is_blocked FROM users WHERE id = $1',
      [decoded.userId]
    )
    if (!result.rowCount) {
      return res.status(401).json({ error: 'User not found' })
    }
    const user = result.rows[0]
    if (!user.is_active || user.is_blocked) {
      return res.status(401).json({ error: 'Account disabled' })
    }

    return res.json({ user: { ...decoded, ...user } })
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }
    console.error('Check session error:', err)
    return res.status(500).json({ error: 'Server error' })
  }
}

// Login controller — returns JWT token for frontend routing
exports.login = async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Missing username or password' });
  }

  try {
    const result = await pool.query(
      'SELECT id, username, password_hash, role, first_name, last_name, phone, email, is_active, is_blocked FROM users WHERE phone = $1 OR email = $1 OR LOWER(username) = LOWER($1)',
      [username.trim()]
    );
    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = result.rows[0];
    const match = user.is_active && !user.is_blocked && user.password_hash && await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    // Update last login
    await pool.query(
      'UPDATE users SET last_login_at = NOW(), last_login_ip = $1 WHERE id = $2',
      [req.ip, user.id]
    );

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    return res.json({
      message: 'Login successful',
      token,
      userId: user.id,
      role: user.role,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      email: user.email
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
};
