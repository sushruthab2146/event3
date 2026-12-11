import { generateEventAutomation, shiftDate } from './automation.js';

/**
 * Populate initial sample venues, vendors, and showcase events if the database is empty.
 */
export function seedDatabaseIfEmpty(db, referenceToday = new Date().toISOString().slice(0, 10)) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const venueCount = db.prepare('SELECT COUNT(*) AS count FROM venues').get().count;
    if (venueCount === 0) {
      const insertVenue = db.prepare(`
        INSERT INTO venues (name, city, capacity, price_per_day, amenities, rating, style)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      const venues = [
        ['Grand Meridian Ballroom', 'Downtown', 450, 4800, 'Chandelier Hall, Bridal Suite, Valet, Commercial Kitchen', 4.9, 'Luxury Ballroom'],
        ['Rosewood Garden Pavilion', 'Westside', 260, 3200, 'Glass Conservatory, Outdoor Lawn, String Lights, Parking', 4.8, 'Garden & Outdoor'],
        ['Apex Innovation Convention Center', 'Tech District', 600, 5500, '4K LED Wall, 4 Breakout Rooms, Fiber Wi-Fi, Stage Rig', 4.7, 'Conference Hall'],
        ['Skyline Rooftop Lounge', 'Midtown', 140, 2100, 'Panoramic Deck, Cocktail Bar, Ambient Sound, Heater Lamps', 4.6, 'Rooftop'],
        ['Heritage Cultural Amphitheater', 'Arts Quarter', 500, 3600, 'Acoustic Stage, Green Rooms, Exhibition Foyer, Box Office', 4.8, 'Auditorium']
      ];
      for (const v of venues) insertVenue.run(...v);
    }

    const vendorCount = db.prepare('SELECT COUNT(*) AS count FROM vendors').get().count;
    if (vendorCount === 0) {
      const insertVendor = db.prepare(`
        INSERT INTO vendors (name, category, price, contact_email, phone, rating, description)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      const vendors = [
        ['Saffron & Sage Culinary', 'Catering', 3400, 'events@saffronsage.example', '+1-555-0101', 4.9, 'Custom multi-cuisine banquets, live food stations, and allergy-safe menus.'],
        ['Artisan Bloom & Drape', 'Decoration', 1950, 'studio@artisanbloom.example', '+1-555-0102', 4.8, 'Bespoke floral arches, themed stage backdrops, and table centerpieces.'],
        ['Lumiere Lens Studio', 'Photography', 2200, 'bookings@lumierelens.example', '+1-555-0103', 4.9, 'Candid event photography, 4K highlight reels, and instant photo gallery.'],
        ['PulseWave Live & DJ', 'Entertainment', 1600, 'stage@pulsewave.example', '+1-555-0104', 4.7, 'Live acoustic ensembles, MC hosting, and high-energy reception DJs.'],
        ['CrystalClear AV Systems', 'Audio/Visual', 1850, 'tech@crystalav.example', '+1-555-0105', 4.8, 'Line-array audio, wireless mics, LED projection, and livestream rigs.'],
        ['SweetCrumb Patisserie', 'Catering', 950, 'orders@sweetcrumb.example', '+1-555-0106', 4.8, 'Tiered celebration cakes, dessert bars, and themed pastry boxes.']
      ];
      for (const v of vendors) insertVendor.run(...v);
    }

    const eventCount = db.prepare('SELECT COUNT(*) AS count FROM events').get().count;
    if (eventCount === 0) {
      const insertEvent = db.prepare(`
        INSERT INTO events (title, event_type, event_date, start_time, end_time, status, budget, expected_guests, organizer, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const sampleEvents = [
        [
          'Aarav & Maya Autumn Wedding',
          'Wedding',
          shiftDate(referenceToday, 18),
          '15:30',
          '23:00',
          'Confirmed',
          18000,
          220,
          'Elena Vance',
          'Garden ceremony followed by ballroom dinner and live acoustic reception.'
        ],
        [
          'NextGen Tech Summit 2026',
          'Corporate',
          shiftDate(referenceToday, 6),
          '08:30',
          '17:30',
          'In Progress',
          22000,
          350,
          'Marcus Sterling',
          'Annual developer & product summit featuring keynotes, workshops, and networking.'
        ],
        [
          'Leo’s 30th Rooftop Bash',
          'Birthday',
          shiftDate(referenceToday, 12),
          '17:00',
          '22:30',
          'Planning',
          6500,
          90,
          'Sophia Chen',
          'Twilight rooftop celebration with custom cocktails, trivia, and live DJ.'
        ],
        [
          'Harmony Heritage Cultural Gala',
          'Cultural',
          shiftDate(referenceToday, 28),
          '16:30',
          '22:00',
          'Planning',
          12500,
          300,
          'Priya Nair',
          'Evening showcase of classical music, folk dance ensembles, and regional cuisine.'
        ]
      ];

      const createdIds = [];
      for (const ev of sampleEvents) {
        const res = insertEvent.run(...ev);
        const id = Number(res.lastInsertRowid);
        createdIds.push(id);
        const eventRow = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
        generateEventAutomation(db, eventRow, referenceToday);
      }

      // Mark a couple of tasks complete/in-progress for realistic progress bars
      db.prepare(`UPDATE tasks SET status = 'Completed' WHERE event_id = ? AND category IN ('Venue', 'Catering')`).run(createdIds[0]);
      db.prepare(`UPDATE tasks SET status = 'Completed' WHERE event_id = ? AND category IN ('Venue', 'Guests')`).run(createdIds[1]);
      db.prepare(`UPDATE tasks SET status = 'In Progress' WHERE event_id = ? AND category = 'Audio/Visual'`).run(createdIds[1]);

      // Add initial venue & vendor bookings
      const insertBooking = db.prepare(`
        INSERT INTO bookings (event_id, resource_type, resource_id, booking_date, agreed_cost, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const ev1 = db.prepare('SELECT event_date FROM events WHERE id = ?').get(createdIds[0]);
      const ev2 = db.prepare('SELECT event_date FROM events WHERE id = ?').get(createdIds[1]);
      const ev3 = db.prepare('SELECT event_date FROM events WHERE id = ?').get(createdIds[2]);

      insertBooking.run(createdIds[0], 'venue', 2, ev1.event_date, 3200, 'Confirmed', 'Full-day garden + conservatory access');
      insertBooking.run(createdIds[0], 'vendor', 1, ev1.event_date, 3400, 'Confirmed', '3-course plated dinner menu');
      insertBooking.run(createdIds[0], 'vendor', 2, ev1.event_date, 1950, 'Confirmed', 'Pastel rose floral arch & table runners');
      insertBooking.run(createdIds[1], 'venue', 3, ev2.event_date, 5500, 'Confirmed', 'Main auditorium + 2 breakout rooms');
      insertBooking.run(createdIds[1], 'vendor', 5, ev2.event_date, 1850, 'Confirmed', 'Dual projector + livestream kit');
      insertBooking.run(createdIds[2], 'venue', 4, ev3.event_date, 2100, 'Pending', 'Awaiting weather canopy confirmation');

      // Add sample guests
      const insertGuest = db.prepare(`
        INSERT INTO guests (event_id, name, email, phone, rsvp_status, party_size, dietary_preference, table_group)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const sampleGuests = [
        [createdIds[0], 'Daniel & Claire Bennett', 'bennett@example.com', '555-2011', 'Confirmed', 2, 'Standard', 'VIP Table 1'],
        [createdIds[0], 'Dr. Ananya Rao', 'ananya@example.com', '555-2012', 'Confirmed', 2, 'Vegetarian', 'VIP Table 1'],
        [createdIds[0], 'Liam O’Connor', 'liam@example.com', '555-2013', 'Pending', 1, 'Gluten-Free', 'Friends Table 3'],
        [createdIds[0], 'Hannah Kim', 'hannah@example.com', '555-2014', 'Confirmed', 2, 'Vegan', 'Friends Table 3'],
        [createdIds[0], 'Victor Alvarez', 'victor@example.com', '555-2015', 'Declined', 1, 'Standard', 'General'],
        [createdIds[1], 'Sarah Jenkins (Keynote)', 'sarah.j@example.com', '555-3011', 'Confirmed', 1, 'Vegetarian', 'Speakers'],
        [createdIds[1], 'Dev Patel', 'dev.p@example.com', '555-3012', 'Confirmed', 1, 'Standard', 'Engineering'],
        [createdIds[1], 'Nadia Al-Mansoor', 'nadia@example.com', '555-3013', 'Pending', 1, 'Halal', 'Product'],
        [createdIds[2], 'Maya Lin', 'maya.l@example.com', '555-4011', 'Confirmed', 2, 'Standard', 'Rooftop Lounge']
      ];
      for (const g of sampleGuests) insertGuest.run(...g);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
