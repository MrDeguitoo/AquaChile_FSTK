// Lazy singleton loader for Google services (email, calendar, drive)
// Equivalent to main's loadServices() in index.js

let emailService, calendarService, driveService;

async function loadServices() {
  if (!emailService) {
    emailService = await import('./email.js');
    calendarService = await import('./calendar.js');
    driveService = await import('./drive.js');
  }
  return { emailService, calendarService, driveService };
}

// For testing: reset cached services so mocks are re-imported
export function __resetServices() {
  emailService = null;
  calendarService = null;
  driveService = null;
}

export { loadServices };