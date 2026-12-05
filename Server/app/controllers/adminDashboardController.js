const pool = require('../models/db');

/**
 * GET /api/admin/dashboard/stats
 * کلیه آمارهای داشبورد ادمین
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalRidesResult,
      activeDriversResult,
      revenueTodayResult,
      totalPassengersResult,
      activeRidesNowResult,
      pendingRequestsResult,
      weeklyRidesResult,
      monthlyRevenueResult,
      driverRatingsResult,
      rideCategoriesResult,
      topDriversResult,
      financialSummaryResult,
      recentRidesResult,
      supportTicketsResult
    ] = await Promise.all([
      // Total rides
      pool.query(`SELECT COUNT(*)::int AS total FROM rides`),

      // Active drivers (online status)
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE dp.status = 'online' AND dl.driver_id IS NOT NULL) AS online,
          COUNT(*) FILTER (WHERE dp.status = 'busy') AS in_trip,
          COUNT(*) FILTER (WHERE dp.status = 'offline' OR dl.driver_id IS NULL) AS offline,
          COUNT(*) AS total
        FROM driver_profiles dp
        LEFT JOIN driver_locations dl ON dl.driver_id = dp.id
        WHERE dp.is_verified = TRUE
      `),

      // Revenue today
      pool.query(`
        SELECT COALESCE(SUM(fare), 0)::bigint AS revenue
        FROM rides
        WHERE status = 'completed'
          AND completed_at >= CURRENT_DATE
      `),

      // Total passengers
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE)::int AS today
        FROM users
        WHERE role = 'passenger'
      `),

      // Active rides now
      pool.query(`
        SELECT COUNT(*)::int AS active
        FROM rides
        WHERE status IN ('accepted', 'arriving', 'arrived', 'in_progress')
      `),

      // Pending requests (no driver assigned)
      pool.query(`
        SELECT COUNT(*)::int AS pending
        FROM ride_requests rr
        WHERE rr.status = 'pending'
          AND NOT EXISTS (
            SELECT 1 FROM rides r
            WHERE r.request_id = rr.id
              AND r.status NOT IN ('cancelled', 'expired')
          )
      `),

      // Weekly rides for chart
      pool.query(`
        SELECT
          to_char(DATE_TRUNC('day', created_at), 'Dy') AS day,
          COUNT(*)::int AS count
        FROM rides
        WHERE created_at >= CURRENT_DATE - INTERVAL '6 days'
        GROUP BY DATE_TRUNC('day', created_at)
        ORDER BY DATE_TRUNC('day', created_at)
      `),

      // Monthly revenue for chart
      pool.query(`
        SELECT
          to_char(DATE_TRUNC('month', completed_at), 'Mon') AS month,
          COALESCE(SUM(fare), 0)::bigint / 1000000.0 AS revenue_millions
        FROM rides
        WHERE status = 'completed'
          AND completed_at >= DATE_TRUNC('year', CURRENT_DATE)
        GROUP BY DATE_TRUNC('month', completed_at)
        ORDER BY DATE_TRUNC('month', completed_at)
      `),

      // Driver rating distribution
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE rating >= 4.5) AS five_star,
          COUNT(*) FILTER (WHERE rating >= 3.5 AND rating < 4.5) AS four_star,
          COUNT(*) FILTER (WHERE rating >= 2.5 AND rating < 3.5) AS three_star,
          COUNT(*) FILTER (WHERE rating >= 1.5 AND rating < 2.5) AS two_star,
          COUNT(*) FILTER (WHERE rating < 1.5) AS one_star
        FROM driver_profiles
        WHERE is_verified = TRUE AND total_rides > 0
      `),

      // Ride categories
      pool.query(`
        SELECT
          ride_type,
          COUNT(*)::int AS count,
          ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) AS percentage
        FROM rides
        WHERE status = 'completed'
          AND created_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY ride_type
      `),

      // Top drivers
      pool.query(`
        SELECT
          u.first_name || ' ' || u.last_name AS name,
          dp.total_rides,
          dp.total_earnings,
          dp.rating
        FROM driver_profiles dp
        JOIN users u ON u.id = dp.user_id
        WHERE dp.is_verified = TRUE
        ORDER BY dp.total_rides DESC
        LIMIT 5
      `),

      // Financial summary
      pool.query(`
        SELECT
          COALESCE(SUM(rs.driver_share), 0)::bigint AS driver_share_total,
          COALESCE(SUM(rs.platform_commission), 0)::bigint AS platform_share_total,
          COALESCE(SUM(rs.company_share), 0)::bigint AS company_share_total,
          COALESCE(SUM(w.frozen_balance), 0)::bigint AS pending_withdrawals
        FROM revenue_shares rs
        JOIN rides r ON r.id = rs.ride_id
        LEFT JOIN wallets w ON w.user_id = rs.driver_id
        WHERE r.status = 'completed'
          AND r.completed_at >= CURRENT_DATE
      `),

      // Recent rides
      pool.query(`
        SELECT
          r.id,
          r.status,
          r.pickup_address,
          r.dropoff_address,
          r.fare::text,
          r.created_at,
          u.first_name || ' ' || u.last_name AS passenger_name,
          dp.id AS driver_id
        FROM rides r
        JOIN users u ON u.id = r.passenger_id
        LEFT JOIN driver_profiles dp ON dp.id = r.driver_id
        ORDER BY r.created_at DESC
        LIMIT 10
      `),

      // Recent support tickets
      pool.query(`
        SELECT
          st.id,
          st.subject,
          st.status,
          st.priority,
          st.created_at,
          u.first_name || ' ' || u.last_name AS user_name
        FROM support_tickets st
        JOIN users u ON u.id = st.user_id
        ORDER BY st.created_at DESC
        LIMIT 5
      `)
    ]);

    // Process weekly rides - ensure all days present
    const daysOfWeek = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];
    const weeklyData = daysOfWeek.map(day => {
      const found = weeklyRidesResult.rows.find(r => r.day.startsWith(day.slice(0,1)));
      return { day, count: found ? parseInt(found.count) : 0 };
    });

    // Process monthly revenue - ensure all months present
    const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    const monthlyData = months.map(month => {
      const found = monthlyRevenueResult.rows.find(r => r.month.startsWith(month.slice(0,3)));
      return { month, revenue: found ? parseFloat(found.revenue_millions) : 0 };
    });

    // Process ride categories
    const categoryMap = {
      normal: 'شهری (عادی)',
      intercity: 'بین‌شهری',
      shared: 'اشتراکی',
      scheduled: 'دربستی',
      airport: 'فرودگاهی'
    };
    const rideCategories = rideCategoriesResult.rows.map(r => ({
      type: r.ride_type,
      label: categoryMap[r.ride_type] || r.ride_type,
      count: parseInt(r.count),
      percentage: parseFloat(r.percentage)
    }));

    res.json({
      stats: {
        totalRides: totalRidesResult.rows[0].total,
        activeDrivers: {
          online: parseInt(activeDriversResult.rows[0].online),
          inTrip: parseInt(activeDriversResult.rows[0].in_trip),
          offline: parseInt(activeDriversResult.rows[0].offline),
          total: parseInt(activeDriversResult.rows[0].total)
        },
        revenueToday: revenueTodayResult.rows[0].revenue,
        totalPassengers: totalPassengersResult.rows[0].total,
        newPassengersToday: parseInt(totalPassengersResult.rows[0].today),
        activeRidesNow: activeRidesNowResult.rows[0].active,
        pendingRequests: pendingRequestsResult.rows[0].pending
      },
      charts: {
        weeklyRides: weeklyData,
        monthlyRevenue: monthlyData,
        driverRatings: {
          five: parseInt(driverRatingsResult.rows[0].five_star),
          four: parseInt(driverRatingsResult.rows[0].four_star),
          three: parseInt(driverRatingsResult.rows[0].three_star),
          two: parseInt(driverRatingsResult.rows[0].two_star),
          one: parseInt(driverRatingsResult.rows[0].one_star)
        },
        rideCategories
      },
      tables: {
        topDrivers: topDriversResult.rows.map(d => ({
          name: d.name,
          rides: parseInt(d.total_rides),
          earnings: d.total_earnings,
          rating: parseFloat(d.rating)
        })),
        financialSummary: {
          driverShare: financialSummaryResult.rows[0].driver_share_total,
          platformShare: financialSummaryResult.rows[0].platform_share_total,
          companyShare: financialSummaryResult.rows[0].company_share_total,
          pendingWithdrawals: financialSummaryResult.rows[0].pending_withdrawals
        },
        recentRides: recentRidesResult.rows.map(r => ({
          id: r.id,
          status: r.status,
          pickup: r.pickup_address,
          dropoff: r.dropoff_address,
          fare: r.fare,
          createdAt: r.created_at,
          passenger: r.passenger_name,
          driverId: r.driver_id
        })),
        supportTickets: supportTicketsResult.rows.map(t => ({
          id: t.id,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          createdAt: t.created_at,
          user: t.user_name
        }))
      }
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};