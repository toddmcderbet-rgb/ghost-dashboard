// TextVerified API Service for SMS verification
// API Docs: https://www.textverified.com/api

interface RentNumberResponse {
  id: string;
  number: string;
  state: string;
}

interface VerificationStatus {
  id: string;
  state: string;
  number: string;
  sms?: string;
  code?: string;
}

export class TextVerifiedService {
  private apiKey: string;
  private baseUrl = "https://www.textverified.com/api/pub/v2";

  constructor(apiKey: string) {
    // Support both "Bearer xxx" and raw key formats
    this.apiKey = apiKey.startsWith("Bearer ") ? apiKey : `Bearer ${apiKey}`;
  }

  // Rent a phone number for Nextdoor verification
  // Service ID 16 is typically Nextdoor
  async rentNumber(serviceId: number = 16): Promise<RentNumberResponse> {
    const response = await fetch(`${this.baseUrl}/verifications`, {
      method: "POST",
      headers: {
        "Authorization": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: serviceId }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to rent number: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // Get verification status and SMS code
  async getVerificationStatus(verificationId: string): Promise<VerificationStatus> {
    const response = await fetch(`${this.baseUrl}/verifications/${verificationId}`, {
      method: "GET",
      headers: {
        "Authorization": this.apiKey,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get verification status: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // Poll for SMS code with retry logic
  async pollForCode(
    verificationId: string,
    maxAttempts: number = 20,
    intervalMs: number = 3000
  ): Promise<string | null> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const status = await this.getVerificationStatus(verificationId);
      
      console.log(`[TextVerified] Poll attempt ${attempt + 1}: state=${status.state}`);
      
      if (status.state === "verificationCompleted" && status.sms) {
        // Extract code from SMS - typically 6 digits
        const codeMatch = status.sms.match(/\b(\d{4,6})\b/);
        if (codeMatch) {
          return codeMatch[1];
        }
        // If no code pattern found, return the full SMS
        return status.sms;
      }
      
      if (status.state === "verificationTimedOut" || status.state === "cancelled") {
        console.log(`[TextVerified] Verification ${status.state}`);
        return null;
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
    
    console.log("[TextVerified] Max poll attempts reached");
    return null;
  }

  // Get available services (for finding Nextdoor service ID)
  async getServices(): Promise<any[]> {
    const response = await fetch(`${this.baseUrl}/services`, {
      method: "GET",
      headers: {
        "Authorization": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get services: ${response.status}`);
    }

    return response.json();
  }
}
