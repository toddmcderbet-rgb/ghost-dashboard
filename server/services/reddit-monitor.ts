import Snoowrap from 'snoowrap';
import { storage } from '../storage';

const INTENT_PHRASES = [
  'looking for',
  'recommend',
  'need a',
  'anyone know',
  'can anyone recommend',
  'does anyone know',
  'suggestions for',
  'who do you use',
  'any recommendations',
  'help finding',
];

interface RedditMonitorResult {
  success: boolean;
  postsScanned: number;
  leadsCreated: number;
  errorMessage?: string;
}

function detectIntent(text: string): boolean {
  const lowerText = text.toLowerCase();
  return INTENT_PHRASES.some(phrase => lowerText.includes(phrase));
}

function detectLocation(text: string): string | null {
  const locationPatterns = [
    /\b(miami|orlando|tampa|jacksonville|fort lauderdale|west palm beach)\b/i,
    /\b(south florida|central florida|north florida)\b/i,
    /\b(florida|fl)\b/i,
    /\b3[0-4]\d{3}\b/, // Florida ZIP codes
  ];
  
  for (const pattern of locationPatterns) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}

function matchesKeywords(text: string, keywords: string[]): string[] {
  const lowerText = text.toLowerCase();
  return keywords.filter(kw => lowerText.includes(kw.toLowerCase()));
}

export async function monitorRedditSource(sourceId: string): Promise<RedditMonitorResult> {
  const source = await storage.getScraperSourceById(sourceId);
  if (!source) {
    return { success: false, postsScanned: 0, leadsCreated: 0, errorMessage: 'Source not found' };
  }

  if (source.platform !== 'reddit') {
    return { success: false, postsScanned: 0, leadsCreated: 0, errorMessage: 'Source is not a Reddit source' };
  }

  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  const username = process.env.REDDIT_USERNAME;
  const password = process.env.REDDIT_PASSWORD;

  if (!clientId || !clientSecret || !username || !password) {
    return { 
      success: false, 
      postsScanned: 0, 
      leadsCreated: 0, 
      errorMessage: 'Reddit API credentials not configured. Please set REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_USERNAME, REDDIT_PASSWORD' 
    };
  }

  try {
    const reddit = new Snoowrap({
      userAgent: `GhostLeads/1.0 (by /u/${username})`,
      clientId,
      clientSecret,
      username,
      password,
    });

    // source.url should be the subreddit name, e.g., "Miami" or "HomeImprovement"
    const subredditName = source.url?.replace(/^\/?(r\/)?/, '') || 'Miami';
    const subreddit = reddit.getSubreddit(subredditName);
    
    // Get new submissions (last 25)
    const submissions = await subreddit.getNew({ limit: 25 });
    
    let postsScanned = 0;
    let leadsCreated = 0;
    const keywords = source.keywords || [];

    for (const post of submissions) {
      postsScanned++;
      
      const fullText = `${post.title} ${post.selftext || ''}`;
      const matchedKeywords = matchesKeywords(fullText, keywords);
      
      if (matchedKeywords.length === 0) continue;
      
      const hasIntent = detectIntent(fullText);
      const location = detectLocation(fullText);
      
      // Check if we already captured this post
      const existingLead = await storage.getScraperLeadByExternalId(post.id);
      if (existingLead) continue;
      
      // Create lead
      await storage.createScraperLead({
        sourceId: source.id,
        platform: 'reddit',
        externalId: post.id,
        authorName: post.author?.name || 'unknown',
        authorProfileUrl: `https://reddit.com/u/${post.author?.name || 'unknown'}`,
        postContent: fullText.substring(0, 2000),
        postUrl: `https://reddit.com${post.permalink}`,
        detectedKeywords: matchedKeywords,
        intentScore: hasIntent ? 80 : 50,
        detectedLocation: location,
        status: 'new',
      });
      
      leadsCreated++;
      console.log(`[Reddit] Found lead: "${post.title.substring(0, 50)}..." in r/${subredditName}`);
    }

    // Update source last scraped time
    await storage.updateScraperSource(sourceId, {
      lastScrapedAt: new Date(),
    });

    return { success: true, postsScanned, leadsCreated };
    
  } catch (error: any) {
    console.error('[Reddit Monitor Error]', error.message);
    return { 
      success: false, 
      postsScanned: 0, 
      leadsCreated: 0, 
      errorMessage: error.message || 'Reddit API error' 
    };
  }
}

export async function streamRedditMonitoring(): Promise<void> {
  // Future: continuous streaming using subreddit.getNewComments() in a loop
  console.log('[Reddit] Streaming not yet implemented - use scan for now');
}
