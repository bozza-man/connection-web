# Twitter API v2 Research Findings

## OAuth 2.0 Authentication Methods

### 1. Bearer Token (App-Only Authentication)
- **Purpose**: Read-only access to public information
- **Use Case**: App-level authentication, no user context
- **Rate Limiting**: Per endpoint at App level
- **Implementation**: Pass Bearer Token in Authorization header
- **Example**: `Authorization: Bearer AAAAAAAAAAAAAAAAAAAAAFnz2wAAAAAAxTmQbp%2BIHDtAhTBbyNJon%2BA72K4%3DeIaigY0QBrv6Rp8KZQQLOTpo9ubw5Jt?WRE8avbi`

### 2. OAuth 2.0 Authorization Code Flow with PKCE
- **Purpose**: User context authentication with granular scopes
- **Use Case**: Acting on behalf of users, accessing private data
- **Benefits**: 
  - More control over application scopes
  - Streamlined consent flow
  - Improved authorization across multiple devices
  - Reduced data burden

## OAuth 2.0 PKCE Implementation

### Required Parameters for Authorization URL:
- `response_type`: Must be "code"
- `client_id`: Found in developer portal under "Client ID"
- `redirect_uri`: Must exactly match callback URLs in app settings
- `state`: Random string up to 500 characters for CSRF protection
- `code_challenge`: PKCE parameter, random secret for each request
- `code_challenge_method`: "S256" or "plain"
- `scope`: Space-separated list of permissions

### Example Authorization URL:
```
https://x.com/i/oauth2/authorize?response_type=code&client_id=M1M5R3BMVy13QmpScXkzTUt5OE46MTpjaQ&redirect_uri=https://www.example.com&scope=tweet.read%20users.read%20account.follows.read%20account.follows.write&state=state&code_challenge=challenge&code_challenge_method=plain
```

## Token Management

### Access Token Validity:
- **Default**: 2 hours unless `offline.access` scope is used
- **Refresh Tokens**: Available with `offline.access` scope
- **Refresh Process**: Use refresh token to obtain new access token without user prompt

### App Settings:
- OAuth 2.0 can be used with X API v2 only
- Client ID visible in App's Keys and Tokens section
- Can enable both OAuth 1.0a and OAuth 2.0 simultaneously

## Client Types

### Confidential Clients:
- Can hold credentials securely without exposing to unauthorized parties
- Keep client secret safe on authorization server
- Types: Web App, Automated App, or bot
- Provided with client secret

### Public Clients:
- Cannot securely store client secrets
- Usually running in browser or mobile device
- Types: Native App, Single page App
- No client secret provided

## Available Scopes

The API supports granular scopes for fine-grained permissions:
- `tweet.read`: Read tweets
- `users.read`: Read user profiles
- `account.follows.read`: Read following/followers
- `account.follows.write`: Manage follows
- `offline.access`: Enable refresh tokens

## Rate Limits

### General Information:
- Rate limits are applied per endpoint
- App-only authentication: Rate limited at App level
- User context authentication: Rate limited per user
- Default window: 15 minutes for most endpoints

### Key Endpoints Rate Limits:
- Follows endpoints: 15 requests per 15 minutes (per user)
- User lookup: Varies by endpoint
- Tweet lookup: Varies by endpoint

## API Endpoints for Social Network Analysis

### User Data:
- `GET /2/users/by/username/{username}`: Get user by username
- `GET /2/users/{id}`: Get user by ID
- `GET /2/users`: Get multiple users

### Follows Data:
- `GET /2/users/{id}/following`: Get users that a user is following
- `GET /2/users/{id}/followers`: Get users following a user
- `POST /2/users/{id}/following`: Follow a user
- `DELETE /2/users/{source_user_id}/following/{target_user_id}`: Unfollow a user

### Tweet Data:
- `GET /2/tweets`: Get tweets by IDs
- `GET /2/users/{id}/tweets`: Get user's tweets
- `GET /2/users/{id}/mentions`: Get user's mentions

## Implementation Considerations

### Security:
- PKCE (Proof Key for Code Exchange) required for security
- State parameter required for CSRF protection
- Exact match validation for redirect URIs

### Best Practices:
- Use OAuth 2.0 for new implementations
- Implement proper token refresh logic
- Handle rate limiting gracefully
- Store tokens securely
- Use minimal required scopes

### Integration Points:
- Authorization URL generation
- Callback handling and code exchange
- Token refresh management
- API request authentication
- Error handling and rate limit management

## Sources:
- https://docs.x.com/resources/fundamentals/authentication/oauth-2-0/overview
- https://docs.x.com/resources/fundamentals/authentication/oauth-2-0/authorization-code
- https://developer.x.com/en/docs/x-api/rate-limits


## CRITICAL LIMITATION: Enterprise Access Required

### Follows Lookup Endpoints (GET followers/following):
- **Status**: ❌ **ENTERPRISE ONLY** since June 26, 2023
- **Affected Endpoints**:
  - `GET /2/users/{id}/followers` - Get users following a specific user
  - `GET /2/users/{id}/following` - Get users that a specific user is following
- **Impact**: Cannot access follower/following lists without Enterprise subscription
- **Alternative**: Only manage follows (follow/unfollow) available on lower tiers

### Available on All Tiers:
- **Manage Follows Endpoints**:
  - `POST /2/users/{id}/following` - Follow a user (50 req/15min Pro, 5 req/15min Basic, 1 req/15min Free)
  - `DELETE /2/users/{source_user_id}/following/{target_user_id}` - Unfollow a user
- **User Profile Data**:
  - `GET /2/users/by/username/{username}` - Get user profile (includes follower/following counts)
  - `GET /2/users/{id}` - Get user by ID

### Rate Limits for Available Endpoints:

#### User Profile Endpoints:
- **Free Tier**: 3 requests/15min per user, 3 requests/15min per app
- **Basic Tier**: 100 requests/24hours per user, 500 requests/24hours per app  
- **Pro Tier**: 900 requests/15min per user, 300 requests/15min per app

#### Follow Management:
- **Daily Limits**: 400 follow actions per day per user, 1,000 actions per day per app
- **Unfollow Limit**: 500 actions per day per app
- **Rate Limits**: 50/15min (Pro), 5/15min (Basic), 1/15min (Free)

## Alternative Approaches for Connection Discovery

### 1. Profile-Based Analysis:
- Extract follower/following counts from user profiles
- Analyze mutual connections through mentions and replies
- Track interaction patterns (likes, retweets, replies)

### 2. Interaction-Based Network Mapping:
- Monitor tweet mentions and replies to identify connections
- Analyze retweet patterns to find influence networks
- Track conversation threads to map relationships

### 3. Content-Based Connection Inference:
- Analyze shared hashtags and topics
- Track co-occurrence in tweet threads
- Monitor collaborative content creation

### 4. Public List Analysis:
- Access public Twitter lists that users create
- Analyze list memberships to infer connections
- Map communities through shared list participation

## Revised Integration Strategy

Given the Enterprise access requirement for direct follower/following data:

### Phase 1: Profile and Interaction Analysis
- Implement user profile discovery
- Track mentions and reply networks
- Analyze retweet and like patterns
- Build influence scoring based on interactions

### Phase 2: Content-Based Network Mapping
- Hashtag co-occurrence analysis
- Topic-based community detection
- Conversation thread analysis
- Collaborative content identification

### Phase 3: Public Data Mining
- Twitter Lists analysis
- Public conversation mapping
- Trending topic participation
- Cross-platform profile matching

### Phase 4: Enterprise Upgrade Path
- Design system to easily integrate follower/following data
- Prepare for potential Enterprise access
- Build comprehensive network analysis once data is available

## Updated Sources:
- https://docs.x.com/x-api/users/follows/introduction
- https://stackoverflow.com/questions/79599967/does-twitter-x-have-apis-to-get-list-of-followers-followings
- https://devcommunity.x.com/t/how-i-know-if-the-user-following-me-or-not-using-api/219990
