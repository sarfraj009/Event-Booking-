const express = require('express');
const router = express.Router();
const { bookEvent, bookBundle, confirmBooking, getAllBookings, getMyBookings, cancelBooking, deleteBooking, rateBooking, checkInBooking, getCheckInStats, exportBookingsCSV, getDemandInsights } = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/auth');

router.post('/', protect, bookEvent);
router.post('/bundle', protect, bookBundle);
router.post('/check-in', protect, authorize('admin', 'organizer'), checkInBooking);
router.get('/check-in/stats', protect, authorize('admin', 'organizer'), getCheckInStats);
router.get('/export/csv', protect, authorize('admin', 'organizer'), exportBookingsCSV);
router.get('/insights', protect, authorize('admin', 'organizer'), getDemandInsights);
router.get('/', protect, authorize('admin', 'organizer'), getAllBookings);
router.put('/:id/confirm', protect, authorize('organizer', 'admin'), confirmBooking);
router.get('/my', protect, getMyBookings);
router.post('/:id/rating', protect, rateBooking);
router.delete('/:id', protect, cancelBooking);
router.delete('/:id/permanent', protect, authorize('admin'), deleteBooking);

module.exports = router;
