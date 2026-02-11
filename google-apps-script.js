// Valhalla Email Notification Script
// Deploy this as a Google Apps Script Web App
//
// Steps:
// 1. Go to https://script.google.com
// 2. Click "New Project"
// 3. Delete everything and paste this code
// 4. Click Deploy → New deployment
// 5. Select "Web app"
// 6. Set: Execute as "Me", Who has access "Anyone"
// 7. Click Deploy
// 8. Copy the Web app URL

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    const { type, recipientEmail, recipientName, bookingData, actionUrl } = data;

    let subject = '';
    let body = '';

    switch(type) {
      case 'booking_submitted_approval':
        subject = `Approval Needed: ${bookingData.shootName}`;
        body = `Hi ${recipientName},

A new booking requires your approval.

Shoot: ${bookingData.shootName}
Client: ${bookingData.client}
Job Bag: ${bookingData.trackNumber}
Date: ${bookingData.shootDate || 'TBC'}
Duration: ${bookingData.duration === 'full_day' ? 'Full Day' : 'Half Day'}
Gear: ${(bookingData.gearItems || []).join(', ') || 'None'}

Review: ${actionUrl}`;
        break;

      case 'booking_approved':
        subject = `Booking Approved: ${bookingData.shootName}`;
        body = `Hi ${recipientName},

Great news! Your booking has been approved.

Shoot: ${bookingData.shootName}
Client: ${bookingData.client}
Date: ${bookingData.shootDate || 'TBC'}

View: ${actionUrl}`;
        break;

      case 'booking_declined':
        subject = `Booking Declined: ${bookingData.shootName}`;
        const reasonText = bookingData.declineReason === 'no_budget' ? 'No Budget' : bookingData.declineReason === 'out_of_budget' ? 'Out of Budget' : 'Cancelled';
        body = `Hi ${recipientName},

Unfortunately, your booking has been declined.

Shoot: ${bookingData.shootName}
Reason: ${reasonText}

View: ${actionUrl}`;
        break;

      case 'booking_needs_confirmation':
        subject = `Date Required: ${bookingData.shootName}`;
        body = `Hi ${recipientName},

Your booking is approved but needs a confirmed date.

Shoot: ${bookingData.shootName}
Client: ${bookingData.client}

Confirm date: ${actionUrl}`;
        break;

      case 'booking_updated_reapproval':
        subject = `Re-Approval Needed: ${bookingData.shootName}`;
        body = `Hi ${recipientName},

A booking has been updated and needs re-approval.

Shoot: ${bookingData.shootName}
Client: ${bookingData.client}

Review: ${actionUrl}`;
        break;

      case 'booking_needs_invoice':
        subject = `Invoice Required: ${bookingData.shootName} - ${bookingData.client}`;
        body = `Hi ${recipientName},

A booking needs an invoice.

Shoot: ${bookingData.shootName}
Client: ${bookingData.client}
Job Bag: ${bookingData.jobBag}
Date: ${bookingData.shootDate}
Duration: ${bookingData.duration}
Account Manager: ${bookingData.accountManager}
Content Creator: ${bookingData.contentCreator}

Gear:
${(bookingData.gearItems || []).join('\n')}

Pricing:
Subtotal: R ${bookingData.pricing?.subtotalExVat?.toFixed(2) || '0.00'}
VAT: R ${bookingData.pricing?.vat?.toFixed(2) || '0.00'}
Total: R ${bookingData.pricing?.totalIncVat?.toFixed(2) || '0.00'}

View: ${actionUrl}`;
        break;

      default:
        subject = `Valhalla Notification: ${bookingData.shootName}`;
        body = `You have a notification regarding ${bookingData.shootName}.

View: ${actionUrl}`;
    }

    GmailApp.sendEmail(recipientEmail, subject, body, {
      name: 'Valhalla'
    });

    return ContentService.createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
