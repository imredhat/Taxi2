const pool = require('../models/db');

// ─── PASSENGER LOCATIONS (موقعیت مسافران) ───────────────────────
exports.getPassengerLocations = async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT pl.id, pl.passenger_id, pl.updated_at,
             ST_Y(pl.location::geometry) AS lat, ST_X(pl.location::geometry) AS lng,
             u.first_name, u.last_name, u.phone
      FROM passenger_locations pl
      JOIN users u ON u.id = pl.passenger_id
    `;
    let countQuery = `SELECT COUNT(*) FROM passenger_locations pl JOIN users u ON u.id = pl.passenger_id`;

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.phone ILIKE $${params.length})`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY pl.updated_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ locations: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get passenger locations error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDES (لیست سفرها) ───────────────────────────────
exports.getRides = async (req, res) => {
  try {
    const { status, search, current, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT r.id, r.ride_type, r.car_class, r.status, r.fare, r.distance_km,
             r.duration_minutes, r.payment_method, r.payment_status,
             r.started_at, r.completed_at, r.cancelled_at, r.created_at,
             u1.first_name AS passenger_first, u1.last_name AS passenger_last, u1.phone AS passenger_phone,
             u2.first_name AS driver_first, u2.last_name AS driver_last, u2.phone AS driver_phone,
             r.pickup_address, r.dropoff_address
      FROM rides r
      LEFT JOIN users u1 ON r.passenger_id = u1.id
      LEFT JOIN driver_profiles dp ON r.driver_id = dp.id
      LEFT JOIN users u2 ON dp.user_id = u2.id
      LEFT JOIN ride_requests q ON q.id = r.request_id
    `;

    let countQuery = `
      SELECT COUNT(*) AS count,
        COUNT(*) FILTER (WHERE r.status='completed')::int AS completed,
        COUNT(*) FILTER (WHERE r.status='cancelled')::int AS cancelled,
        COUNT(*) FILTER (WHERE r.status IN ('accepted','arriving','arrived','in_progress'))::int AS active,
        COUNT(*) FILTER (WHERE r.payment_status='completed')::int AS paid
      FROM rides r
      LEFT JOIN users u1 ON r.passenger_id = u1.id
      LEFT JOIN driver_profiles dp ON r.driver_id = dp.id
      LEFT JOIN users u2 ON dp.user_id = u2.id
      LEFT JOIN ride_requests q ON q.id = r.request_id
    `;

    if (current === 'true') {
      conditions.push("r.status IN ('accepted','arriving','arrived','in_progress')");
    }
    for (const [key,column] of [['passengerId','r.passenger_id'],['driverId','r.driver_id']]) {
      const value=req.query[key];
      if(value===undefined||value==='')continue;
      if(!require('../middleware/passenger').uuid(value))return res.status(400).json({error:'شناسه مسافر یا راننده معتبر نیست.'});
      params.push(value);
      conditions.push(`${column}=$${params.length}`);
    }
    const reportText = { origin: 'r.pickup_address', destination: 'r.dropoff_address', passengerName: "concat_ws(' ',u1.first_name,u1.last_name)", passengerPhone: 'u1.phone', driver: "concat_ws(' ',u2.first_name,u2.last_name,u2.phone)" };
    for (const [key, column] of Object.entries(reportText)) {
      const value = req.query[key];
      if (value === undefined || value === '') continue;
      if (typeof value !== 'string' || value.length > 200) return res.status(400).json({error:'فیلتر جستجو معتبر نیست.'});
      params.push(value.trim());
      conditions.push(`strpos(lower(${column}),lower($${params.length})) > 0`);
    }
    for (const [key, column, end] of [
      ['createdFrom','COALESCE(q.created_at,r.created_at)',false], ['createdTo','COALESCE(q.created_at,r.created_at)',true],
      ['rideFrom','COALESCE(r.started_at,q.scheduled_at,r.created_at)',false], ['rideTo','COALESCE(r.started_at,q.scheduled_at,r.created_at)',true],
    ]) {
      const value = req.query[key];
      if (value === undefined || value === '') continue;
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) return res.status(400).json({error:'تاریخ فیلتر معتبر نیست.'});
      params.push(value);
      conditions.push(`${column} ${end?' < ':' >= '} (($${params.length}::date ${end?'+ 1':''})::timestamp AT TIME ZONE 'Asia/Tehran')`);
    }
    if (req.query.payment) {
      if (!['pending','processing','completed','failed','refunded'].includes(req.query.payment)) return res.status(400).json({error:'وضعیت پرداخت معتبر نیست.'});
      params.push(req.query.payment);
      conditions.push(`r.payment_status=$${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u1.first_name ILIKE $${params.length} OR u1.last_name ILIKE $${params.length} OR u1.phone ILIKE $${params.length} OR u2.first_name ILIKE $${params.length} OR u2.last_name ILIKE $${params.length} OR u2.phone ILIKE $${params.length} OR r.pickup_address ILIKE $${params.length} OR r.dropoff_address ILIKE $${params.length})`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY r.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    const {count, ...summary}=countResult.rows[0];
    res.json({ rides: result.rows, total: parseInt(count), summary, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get rides error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getRideById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT r.*,
             u1.first_name AS passenger_first, u1.last_name AS passenger_last, u1.phone AS passenger_phone,
             u2.first_name AS driver_first, u2.last_name AS driver_last, u2.phone AS driver_phone
      FROM rides r
      LEFT JOIN users u1 ON r.passenger_id = u1.id
      LEFT JOIN driver_profiles dp ON r.driver_id = dp.id
      LEFT JOIN users u2 ON dp.user_id = u2.id
      WHERE r.id = $1
    `, [id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Ride not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get ride error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDE REQUESTS (درخواستهای سفر) ─────────────────────
exports.getRideRequests = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT rr.id, rr.ride_type, rr.car_class, rr.status, rr.estimated_fare,
             rr.distance_km, rr.duration_minutes, rr.surge_multiplier,
             rr.passenger_count, rr.notes, rr.scheduled_at, rr.created_at,
             rr.pickup_address, rr.dropoff_address, rr.pickup_poi, rr.dropoff_poi,
             rr.updated_at, rr.booking_details, md5(to_jsonb(rr)::text) AS edit_version,
             assigned.ride_id, assigned.driver_id, assigned.vehicle_id, assigned.ride_status,
             assigned.driver_first_name, assigned.driver_last_name, assigned.driver_phone, assigned.license_plate,
             u.first_name, u.last_name, u.phone
      FROM ride_requests rr
      LEFT JOIN users u ON rr.passenger_id = u.id
      LEFT JOIN LATERAL (
        SELECT r.id AS ride_id,r.driver_id,r.vehicle_id,r.status AS ride_status,
               du.first_name AS driver_first_name,du.last_name AS driver_last_name,du.phone AS driver_phone,v.license_plate
        FROM rides r JOIN driver_profiles dp ON dp.id=r.driver_id JOIN users du ON du.id=dp.user_id JOIN vehicles v ON v.id=r.vehicle_id
        WHERE r.request_id=rr.id AND r.status NOT IN ('cancelled','expired') ORDER BY r.created_at DESC LIMIT 1
      ) assigned ON true
    `;
    let countQuery = `SELECT COUNT(*) FROM ride_requests rr LEFT JOIN users u ON rr.passenger_id = u.id`;

    if (status) {
      params.push(status);
      conditions.push(`rr.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.phone ILIKE $${params.length} OR rr.pickup_address ILIKE $${params.length} OR rr.dropoff_address ILIKE $${params.length})`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY rr.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ requests: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get ride requests error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDE LOCATIONS (موقعیتهای سفر) ─────────────────────
exports.getRideLocations = async (req, res) => {
  try {
    const { ride_id, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT rl.id, rl.ride_id, rl.heading, rl.speed, rl.recorded_at,
             ST_X(rl.location::geometry) AS lng, ST_Y(rl.location::geometry) AS lat
      FROM ride_locations rl
    `;
    let countQuery = `SELECT COUNT(*) FROM ride_locations rl`;

    if (ride_id) {
      params.push(ride_id);
      conditions.push(`rl.ride_id = $${params.length}`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY rl.recorded_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ locations: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get ride locations error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── FAVORITE LOCATIONS (م.Entities مورد علاقه) ──────────────
exports.getFavoriteLocations = async (req, res) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT fl.id, fl.user_id, fl.name, fl.name_fa, fl.address, fl.created_at,
             ST_Y(fl.location::geometry) AS lat, ST_X(fl.location::geometry) AS lng,
             u.first_name, u.last_name, u.phone
      FROM favorite_locations fl
      LEFT JOIN users u ON u.id = fl.user_id
    `;
    let countQuery = `SELECT COUNT(*) FROM favorite_locations fl LEFT JOIN users u ON u.id = fl.user_id`;

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(fl.name ILIKE $${params.length} OR fl.name_fa ILIKE $${params.length} OR fl.address ILIKE $${params.length} OR u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.phone ILIKE $${params.length})`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY fl.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ favorites: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get favorite locations error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.createFavoriteLocation = async (req, res) => {
  try {
    const { user_id, name, name_fa, address, lat, lng } = req.body;
    if (!user_id || !name || !address || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)))
      return res.status(400).json({ error: 'کاربر، نام، آدرس و مختصات معتبر الزامی است' });
    const result = await pool.query(
      `INSERT INTO favorite_locations (user_id, name, name_fa, address, location)
       VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography)
       RETURNING id, user_id, name, name_fa, address, created_at, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng`,
      [user_id, name, name_fa || null, address, Number(lng), Number(lat)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create favorite location error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateFavoriteLocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, name_fa, address, lat, lng } = req.body;
    const result = await pool.query(
      `UPDATE favorite_locations SET
         name = COALESCE($1, name), name_fa = COALESCE($2, name_fa), address = COALESCE($3, address),
         location = CASE WHEN $4::float IS NOT NULL AND $5::float IS NOT NULL
                         THEN ST_SetSRID(ST_MakePoint($5, $4), 4326)::geography ELSE location END,
         created_at = created_at
       WHERE id = $6
       RETURNING id, user_id, name, name_fa, address, created_at, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng`,
      [name, name_fa, address, lat !== undefined ? Number(lat) : null, lng !== undefined ? Number(lng) : null, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update favorite location error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.deleteFavoriteLocation = async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM favorite_locations WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Not found' });
    res.status(204).end();
  } catch (err) {
    console.error('Delete favorite location error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDE STOPS (توقفهای سفر) ───────────────────────────
exports.getRideStops = async (req, res) => {
  try {
    const { ride_id, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT rs.id, rs.ride_id, rs.stop_order, rs.address,
             rs.arrival_time, rs.departure_time, rs.created_at,
             ST_X(rs.location::geometry) AS lng, ST_Y(rs.location::geometry) AS lat
      FROM ride_stops rs
    `;
    let countQuery = `SELECT COUNT(*) FROM ride_stops rs`;

    if (ride_id) {
      params.push(ride_id);
      conditions.push(`rs.ride_id = $${params.length}`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY rs.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ stops: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get ride stops error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDE SCHEDULES (برنامهریزی سفرها) ──────────────────
exports.getRideSchedules = async (req, res) => {
  try {
    const { is_active, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT rs.id, rs.recurrence, rs.recurrence_days, rs.next_trigger_at,
             rs.last_triggered_at, rs.is_active, rs.created_at, rs.request_template,
             u.first_name, u.last_name, u.phone
      FROM ride_schedules rs
      LEFT JOIN users u ON rs.user_id = u.id
    `;
    let countQuery = `SELECT COUNT(*) FROM ride_schedules rs`;

    if (is_active !== undefined && is_active !== '') {
      params.push(is_active === 'true');
      conditions.push(`rs.is_active = $${params.length}`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY rs.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ schedules: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get ride schedules error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── RIDE MESSAGES (پیامهای سفر) ─────────────────────────
exports.getRideMessages = async (req, res) => {
  try {
    const { ride_id, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];

    let query = `
      SELECT rm.id, rm.ride_id, rm.message, rm.message_type, rm.is_read, rm.created_at,
             u.first_name, u.last_name, u.phone, u.role
      FROM ride_messages rm
      LEFT JOIN users u ON rm.sender_id = u.id
    `;
    let countQuery = `SELECT COUNT(*) FROM ride_messages rm`;

    if (ride_id) {
      params.push(ride_id);
      conditions.push(`rm.ride_id = $${params.length}`);
    }

    if (conditions.length) {
      const where = ' WHERE ' + conditions.join(' AND ');
      query += where;
      countQuery += where;
    }

    query += ` ORDER BY rm.created_at DESC`;
    params.push(limit);
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
    ]);

    res.json({ messages: result.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get ride messages error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─── CREATE RIDE ───────────────────────────────────────────
exports.createRide = async (req, res) => {
  try {
    const {
      passenger_id,
      driver_id,
      vehicle_id,
      ride_type,
      car_class,
      status,
      fare,
      distance_km,
      duration_minutes,
      payment_method,
      payment_status,
      pickup_address,
      dropoff_address,
      pickup_city,
      pickup_province,
      dropoff_city,
      dropoff_province,
      pickup_location,
      dropoff_location,
      started_at,
      completed_at,
      cancelled_at,
    } = req.body;
    // Basic validation
    if (!passenger_id || !driver_id || !vehicle_id) return res.status(400).json({ error: 'passenger_id, driver_id, and vehicle_id required' });
    const result = await pool.query(
      `INSERT INTO rides (
        passenger_id,
        driver_id,
        vehicle_id,
        ride_type,
        car_class,
        status,
        fare,
        distance_km,
        duration_minutes,
        payment_method,
        payment_status,
        pickup_address,
        dropoff_address,
        pickup_city,
        pickup_province,
        dropoff_city,
        dropoff_province,
        pickup_location,
        dropoff_location,
        started_at,
        completed_at,
        cancelled_at,
        created_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,NOW()
      ) RETURNING *`,
      [
        passenger_id,
        driver_id,
        vehicle_id,
        ride_type || 'normal',
        car_class || (ride_type==='intercity'?'eco_intercity':'eco_city'),
        status || 'pending',
        fare || 0,
        distance_km || 0,
        duration_minutes || 0,
        payment_method || 'cash',
        payment_status || 'pending',
        pickup_address || null,
        dropoff_address || null,
        pickup_city || null,
        pickup_province || null,
        dropoff_city || null,
        dropoff_province || null,
        pickup_location || null,
        dropoff_location || null,
        started_at || null,
        completed_at || null,
        cancelled_at || null,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create ride error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.createRideStop = async (req, res) => {
  try {
    const { ride_id, stop_order, address, lat, lng } = req.body;
    if (!ride_id) return res.status(400).json({ error: 'ride_id required' });
    const result = await pool.query(
      `INSERT INTO ride_stops (ride_id, stop_order, location, address) VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5) RETURNING id, ride_id, stop_order, address, created_at`,
      [ride_id, stop_order || 1, lng || 0, lat || 0, address || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create ride stop error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};
