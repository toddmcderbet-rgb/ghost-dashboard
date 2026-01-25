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

    const data = await response.json();
    
    if (!data.id || !data.number) {
      throw new Error(`Invalid response from TextVerified: ${JSON.stringify(data)}`);
    }

    return data;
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

  // Extract verification code from SMS text
  private extractCode(sms: string): string | null {
    // Common patterns: 4-6 digit codes
    const patterns = [
      /\b(\d{6})\b/,  // 6 digits
      /\b(\d{5})\b/,  // 5 digits
      /\b(\d{4})\b/,  // 4 digits
      /code[:\s]+(\d{4,6})/i,  // "code: 123456" or "code 123456"
      /is[:\s]+(\d{4,6})/i,    // "is: 123456" or "is 123456"
    ];
    
    for (const pattern of patterns) {
      const match = sms.match(pattern);
      if (match) {
        return match[1];
      }
    }
    
    return null;
  }

  // Poll for SMS code with retry logic and backoff
  async pollForCode(
    verificationId: string,
    maxAttempts: number = 30,
    baseIntervalMs: number = 3000
  ): Promise<string | null> {
    let consecutiveErrors = 0;
    const maxConsecutiveErrors = 3;
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const status = await this.getVerificationStatus(verificationId);
        consecutiveErrors = 0;  // Reset on success
        
        console.log(`[TextVerified] Poll ${attempt + 1}/${maxAttempts}: state=${status.state}`);
        
        // Handle different completion states
        const completedStates = [
          "verificationCompleted",
          "completed", 
          "smsReceived",
          "Completed",
        ];
        
        if (completedStates.includes(status.state)) {
          // Check code field first
          if (status.code) {
            console.log("[TextVerified] Found code in code field");
            return status.code;
          }
          
          // Then try to extract from SMS
          if (status.sms) {
            const code = this.extractCode(status.sms);
            if (code) {
              console.log(`[TextVerified] Extracted code from SMS: ${code}`);
              return code;
            }
            // Return full SMS if no code pattern found
            console.log("[TextVerified] No code pattern found, returning SMS text");
            return status.sms;
          }
        }
        
        // Check for failure states
        const failureStates = [
          "verificationTimedOut",
          "timedOut",
          "cancelled",
          "failed",
          "expired",
          "Cancelled",
          "TimedOut",
          "Failed",
        ];
        
        if (failureStates.includes(status.state)) {
          console.log(`[TextVerified] Verification ${status.state}`);
          return null;
        }
        
        // Wait before next poll with slight backoff
        const interval = baseIntervalMs + (attempt * 200);  // Gradual backoff
        await new Promise(resolve => setTimeout(resolve, Math.min(interval, 10000)));
        
      } catch (error) {
        consecutiveErrors++;
        console.error(`[TextVerified] Poll error (${consecutiveErrors}/${maxConsecutiveErrors}):`, error);
        
        if (consecutiveErrors >= maxConsecutiveErrors) {
          console.error("[TextVerified] Too many consecutive errors, aborting");
          return null;
        }
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, baseIntervalMs * 2));
      }
    }
    
    console.log("[TextVerified] Max poll attempts reached");
    return null;
  }

  // Cancel an active verification
  async cancelVerification(verificationId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/verifications/${verificationId}`, {
        method: "DELETE",
        headers: {
          "Authorization": this.apiKey,
        },
      });
      return response.ok;
    } catch (error) {
      console.error("[TextVerified] Failed to cancel verification:", error);
      return false;
    }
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
  
  // Get account balance
  async getBalance(): Promise<number> {
    const response = await fetch(`${this.baseUrl}/balance`, {
      method: "GET",
      headers: {
        "Authorization": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get balance: ${response.status}`);
    }

    const data = await response.json();
    return data.balance || 0;
  }
}
