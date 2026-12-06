# Central Ride

A real-time campus transport web app. Students request rides and parcel deliveries, drivers accept and complete them, and administrators monitor trips, ratings and emergencies. Built as a final year project.

## Features

**Student**
- Request a ride, parcel delivery or emergency pickup
- Pick pickup and destination by search, quick campus chips, or a pin on the map
- See the route, ETA and fare before confirming
- Track the driver live and share a 4-digit OTP to start the trip
- SOS button, trip history, ratings

**Driver**
- See nearby requests and accept one
- Navigate to the pickup and see the student's pickup point
- Verify the OTP to start the trip
- Earnings dashboard

**Admin**
- Dashboard with active trips and SOS alerts
- All transaction records
- Ratings monitor

## Tech stack

All free or open source.

| Area | Tool |
|---|---|
| Front end | React, Vite |
| Auth and database | Firebase Authentication and Cloud Firestore (Spark plan) |
| Maps | Leaflet (`react-leaflet`) with OpenStreetMap tiles |
| Routing | OSRM public API |
| Place search | Photon geocoder |
| Font | Inter (`@fontsource/inter`) |

## Getting started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a Firebase project. Enable Google sign-in and Cloud Firestore, then put your web app config in `src/firebase.js`.
3. Publish the security rules from `firestore.rules` (Firebase console, Firestore, Rules).
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173`.

To test on a phone on the same Wi-Fi:
```bash
npm run dev -- --host
```

### Creating an admin
Admins cannot sign up from the login screen. After signing in once, open the Firebase console, find your document in the `users` collection, and set `role` to `admin`.

### Campus locations
Edit `src/constants/campus.js` to set the real campus centre and the list of quick places (Library, Main gate, Clinic and so on). Use real coordinates.

## Project structure

```text
src/
├── components/
│   ├── InteractiveMap.jsx   # Map, markers, routing and geocoding
│   ├── BottomNav.jsx        # Floating bottom navigation
│   ├── Login.jsx            # Google sign-in and role selection
│   ├── Profile.jsx          # Profile form, logout, clear cache
│   ├── Splash.jsx           # Loading screen
│   ├── ErrorBoundary.jsx    # Shows a message instead of a blank page
│   └── RoleSwitcher.jsx     # Dev-only role switcher (hidden in production)
├── constants/
│   └── campus.js            # Campus centre and quick places
├── context/
│   ├── AuthContext.jsx      # Sign-in session and user document
│   └── RideContext.jsx      # Real-time Firestore listeners and ride actions
├── views/
│   ├── student/             # StudentHome, StudentHistory
│   ├── driver/              # DriverHome, DriverEarnings
│   └── admin/               # AdminDashboard, AdminRatings, AdminRecords
├── firebase.js              # Firebase configuration
├── index.css                # Design tokens and global styles
├── main.jsx                 # Entry point
└── App.jsx                  # Routes by role
```

## How a ride works

```text
requested -> accepted -> arrived -> in_progress -> driver_rating -> payment_pending -> student_rating -> completed
                                                                      (cancelled at any point before in_progress)
```

1. **Request:** the student picks a pickup and destination. The app geocodes with Photon, routes with OSRM, calculates the fare, and creates a ride document with `status: requested`.
2. **Accept:** drivers listening to `requested` rides accept one. The ride gets the driver's ID and a 4-digit OTP.
3. **Pickup:** the driver taps "Arrived at pickup". While the ride is accepted or arrived, the student's location is shared with the driver.
4. **Start:** the student gives the OTP. The driver enters it and the ride becomes `in_progress`.
5. **Payment:** the driver taps "Complete". The student pays the driver by Mobile Money outside the app and confirms "I have paid".
6. **Rating:** both users rate each other and the ride is `completed`.

## Design

Black and white, mobile first, Inter font. Buttons and chips are pills, cards use a 16px radius. Colours, radii and shadows are CSS variables in `src/index.css`. See `DESIGN.md` for the full rules.

## Security

Firestore rules in `firestore.rules` are role based:
- Users can read and edit only their own profile and cannot change their own role.
- Students create rides and can cancel their own.
- Drivers can read open requests and update rides assigned to them.
- Admins can read everything.

## Known limitations

- **Payment is manual.** The Mobile Money step is a confirmation, not a payment integration.
- **The OTP is stored in the ride document**, so the assigned driver's app can read it. Hiding it properly needs server-side code (Cloud Functions), which needs a paid Firebase plan. Listed as future work.
- **Public OSRM, Photon and OpenStreetMap servers are rate limited.** Fine for a demo, not for heavy traffic.
- **Location accuracy depends on the device.** Phones with GPS are far more accurate than laptops.
- **Free Firebase plan limits reads and writes**, so live location updates are throttled.

## Future work

- Automated Mobile Money payments
- Push notifications
- Server-side OTP verification
- Driver verification and vehicle records
- Offline support

## Troubleshooting

- **Blank page:** open the browser console (F12) and read the error. The error boundary should show a message instead of a blank page.
- **Old version showing on a phone:** Profile, then Danger zone, then "Clear cache and fix app".
- **Permission denied errors:** check the security rules and that your user document has the right `role`.
- **Map shows the wrong place:** check `CAMPUS_CENTER` in `src/constants/campus.js` and test on a real phone.