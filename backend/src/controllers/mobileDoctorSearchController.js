import { pool } from '../config/db.js';

export const getDoctorByName = async (req, res) => {
  const { name } = req.params;

  if (!name || name.trim().length < 1) {
    return res.status(400).json({ success: false, message: 'Search term is required' });
  }

  // Strip honorific prefixes so "Dr. Kanhaiya Lal" finds "Kanhaiya Lal" in DB
  const cleanName = name.trim().replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '').trim() || name.trim();

  try {
    const { rows: doctors } = await pool.query(
      `SELECT id, name, email, number, age, gender, hospital, speciality, latitude, longitude, address, experience, rating
       FROM "Doctor"
       WHERE name ILIKE $1 OR hospital ILIKE $1 OR speciality ILIKE $1 OR COALESCE(address, '') ILIKE $1
       ORDER BY name ASC`,
      [`%${cleanName}%`]
    );

    res.status(200).json({ success: true, count: doctors.length, data: doctors });
  } catch (error) {
    console.error('getDoctorByName error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /api/user/doctor/:doctorId
export const getDoctorById = async (req, res) => {
  const userId = req.user.id;
  const { doctorId } = req.params;

  if (!doctorId) {
    return res.status(400).json({ success: false, message: 'Doctor ID is required' });
  }

  try {
    const { rows: doctors } = await pool.query(
      `SELECT id, name, email, number, age, gender, hospital, speciality, latitude, longitude, address, experience, rating, created_at
       FROM "Doctor"
       WHERE id = $1`,
      [doctorId]
    );

    if (doctors.length === 0) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const { rows: users } = await pool.query(
      `SELECT "registeredDoctorId" FROM "User" WHERE id = $1`,
      [userId]
    );

    let registered = false;
    let message = 'Doctor fetched successfully';

    if (!users[0].registeredDoctorId) {
      await pool.query(
        `UPDATE "User" SET "registeredDoctorId" = $1, "updated_at" = NOW() WHERE id = $2`,
        [doctorId, userId]
      );
      registered = true;
      message = 'Doctor fetched and registered to your account';
    // FIX 7: Was parseInt(doctorId) — breaks with UUIDs (parseInt of UUID = NaN).
    //         Compare as strings directly; both are the same type from the DB.
    } else if (String(users[0].registeredDoctorId) === String(doctorId)) {
      registered = true;
      message = 'Doctor fetched (already your registered doctor)';
    }

    res.status(200).json({
      success: true,
      message,
      isRegisteredToYou: registered,
      data: doctors[0]
    });
  } catch (error) {
    console.error('getDoctorById error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
