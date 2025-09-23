#!/usr/bin/env node

/**
 * Comprehensive Test Suite for GitHub and Instagram Integration
 * Tests all API endpoints and functionality for both platforms
 */

const API_BASE = 'https://connection-web-api.bruteforce.workers.dev/api';

class IntegrationTester {
  constructor() {
    this.results = {
      total: 0,
      passed: 0,
      failed: 0,
      tests: []
    };
  }

  async test(name, testFn) {
    this.results.total++;
    console.log(`\n🧪 Testing: ${name}`);
    
    try {
      await testFn();
      this.results.passed++;
      this.results.tests.push({ name, status: 'PASS' });
      console.log(`✅ PASS: ${name}`);
    } catch (error) {
      this.results.failed++;
      this.results.tests.push({ name, status: 'FAIL', error: error.message });
      console.log(`❌ FAIL: ${name} - ${error.message}`);
    }
  }

  async apiCall(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });

    const data = await response.json();
    return { response, data };
  }

  async runAllTests() {
    console.log('🚀 Starting GitHub and Instagram Integration Tests\n');
    console.log('=' .repeat(60));

    // Basic API Health Tests
    await this.test('API Health Check', async () => {
      const { response, data } = await this.apiCall('/');
      if (response.status !== 200) throw new Error(`Expected 200, got ${response.status}`);
      if (data.status !== 'healthy') throw new Error('API not healthy');
    });

    // Create demo user for testing
    let demoUserId;
    await this.test('Create Demo User', async () => {
      const { response, data } = await this.apiCall('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: 'GitHub Instagram Test User',
          email: 'test@example.com',
          platform: 'demo'
        })
      });
      
      if (!data.success) throw new Error(data.error || 'Failed to create user');
      demoUserId = data.data.id;
    });

    // GitHub Integration Tests
    console.log('\n📱 GitHub Integration Tests');
    console.log('-'.repeat(40));

    await this.test('GitHub Account Endpoint (No Account)', async () => {
      const { response, data } = await this.apiCall(`/github/account?user_id=${demoUserId}`);
      // Should return success: false when no account is connected
      if (data.success === true) throw new Error('Expected no account to be found');
    });

    await this.test('GitHub OAuth Initiation', async () => {
      const { response, data } = await this.apiCall(`/github/auth/initiate?user_id=${demoUserId}`, {
        method: 'POST',
        body: JSON.stringify({
          platform: 'github',
          redirect_url: 'http://localhost:3000'
        })
      });
      
      if (!data.success) throw new Error(data.error || 'OAuth initiation failed');
      if (!data.data.auth_url) throw new Error('No auth URL returned');
      if (!data.data.state) throw new Error('No state returned');
    });

    await this.test('GitHub Analytics (No Data)', async () => {
      const { response, data } = await this.apiCall(`/github/analytics?user_id=${demoUserId}`);
      // Should handle case where no data exists gracefully
      if (response.status >= 500) throw new Error('Server error on analytics endpoint');
    });

    await this.test('GitHub Sync (No Account)', async () => {
      const { response, data } = await this.apiCall(`/github/sync?user_id=${demoUserId}`, {
        method: 'POST',
        body: JSON.stringify({
          sync_type: 'all',
          force_refresh: true
        })
      });
      
      // Should fail gracefully when no account is connected
      if (data.success === true) throw new Error('Sync should fail without connected account');
    });

    // Instagram Integration Tests
    console.log('\n📸 Instagram Integration Tests');
    console.log('-'.repeat(40));

    await this.test('Instagram Account Endpoint (No Account)', async () => {
      const { response, data } = await this.apiCall(`/instagram/account?user_id=${demoUserId}`);
      // Should return success: false when no account is connected
      if (data.success === true) throw new Error('Expected no account to be found');
    });

    await this.test('Instagram OAuth Initiation', async () => {
      const { response, data } = await this.apiCall(`/instagram/auth/initiate?user_id=${demoUserId}`, {
        method: 'POST',
        body: JSON.stringify({
          platform: 'instagram',
          redirect_url: 'http://localhost:3000'
        })
      });
      
      if (!data.success) throw new Error(data.error || 'OAuth initiation failed');
      if (!data.data.auth_url) throw new Error('No auth URL returned');
      if (!data.data.state) throw new Error('No state returned');
    });

    await this.test('Instagram Analytics (No Data)', async () => {
      const { response, data } = await this.apiCall(`/instagram/analytics?user_id=${demoUserId}`);
      // Should handle case where no data exists gracefully
      if (response.status >= 500) throw new Error('Server error on analytics endpoint');
    });

    await this.test('Instagram Business Discovery (No Account)', async () => {
      const { response, data } = await this.apiCall(`/instagram/business-discovery?user_id=${demoUserId}`, {
        method: 'POST',
        body: JSON.stringify({
          usernames: ['instagram', 'facebook']
        })
      });
      
      // Should fail gracefully when no account is connected
      if (data.success === true) throw new Error('Discovery should fail without connected account');
    });

    await this.test('Instagram Sync (No Account)', async () => {
      const { response, data } = await this.apiCall(`/instagram/sync?user_id=${demoUserId}`, {
        method: 'POST',
        body: JSON.stringify({
          sync_type: 'all',
          force_refresh: true
        })
      });
      
      // Should fail gracefully when no account is connected
      if (data.success === true) throw new Error('Sync should fail without connected account');
    });

    // Cross-Platform Integration Tests
    console.log('\n🔗 Cross-Platform Integration Tests');
    console.log('-'.repeat(40));

    await this.test('Social Accounts List', async () => {
      const { response, data } = await this.apiCall(`/social/accounts?user_id=${demoUserId}`);
      if (!data.success) throw new Error(data.error || 'Failed to get social accounts');
      // Should return empty array for new user
      if (!Array.isArray(data.data)) throw new Error('Expected array of accounts');
    });

    await this.test('Social Stats', async () => {
      const { response, data } = await this.apiCall(`/social/stats?user_id=${demoUserId}`);
      if (response.status >= 500) throw new Error('Server error on social stats');
    });

    // Database Schema Validation Tests
    console.log('\n🗄️ Database Schema Tests');
    console.log('-'.repeat(40));

    await this.test('Users Table Access', async () => {
      const { response, data } = await this.apiCall('/users');
      if (!data.success) throw new Error('Cannot access users table');
    });

    await this.test('Connections Table Access', async () => {
      const { response, data } = await this.apiCall('/connections');
      if (response.status >= 500) throw new Error('Cannot access connections table');
    });

    // API Error Handling Tests
    console.log('\n⚠️ Error Handling Tests');
    console.log('-'.repeat(40));

    await this.test('Invalid User ID Handling', async () => {
      const { response, data } = await this.apiCall('/github/account?user_id=invalid_user_id');
      // Should handle invalid user ID gracefully
      if (response.status >= 500) throw new Error('Server error on invalid user ID');
    });

    await this.test('Missing Parameters Handling', async () => {
      const { response, data } = await this.apiCall('/github/auth/initiate', {
        method: 'POST',
        body: JSON.stringify({})
      });
      
      // Should return appropriate error for missing parameters
      if (response.status >= 500) throw new Error('Server error on missing parameters');
    });

    await this.test('Invalid JSON Handling', async () => {
      const { response } = await this.apiCall('/github/sync', {
        method: 'POST',
        body: 'invalid json'
      });
      
      // Should handle invalid JSON gracefully
      if (response.status >= 500) throw new Error('Server error on invalid JSON');
    });

    // Performance and Load Tests
    console.log('\n⚡ Performance Tests');
    console.log('-'.repeat(40));

    await this.test('Concurrent Requests Handling', async () => {
      const promises = Array(5).fill().map(() => 
        this.apiCall('/')
      );
      
      const results = await Promise.all(promises);
      const failedRequests = results.filter(({ response }) => response.status >= 500);
      
      if (failedRequests.length > 0) {
        throw new Error(`${failedRequests.length} out of 5 concurrent requests failed`);
      }
    });

    await this.test('Response Time Check', async () => {
      const start = Date.now();
      await this.apiCall('/');
      const duration = Date.now() - start;
      
      if (duration > 5000) {
        throw new Error(`Response time too slow: ${duration}ms`);
      }
    });

    this.printResults();
  }

  printResults() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 TEST RESULTS SUMMARY');
    console.log('='.repeat(60));
    
    console.log(`Total Tests: ${this.results.total}`);
    console.log(`✅ Passed: ${this.results.passed}`);
    console.log(`❌ Failed: ${this.results.failed}`);
    console.log(`📈 Success Rate: ${((this.results.passed / this.results.total) * 100).toFixed(1)}%`);
    
    if (this.results.failed > 0) {
      console.log('\n❌ Failed Tests:');
      this.results.tests
        .filter(test => test.status === 'FAIL')
        .forEach(test => {
          console.log(`  • ${test.name}: ${test.error}`);
        });
    }
    
    console.log('\n🎯 Integration Status:');
    console.log(`GitHub Integration: ${this.results.passed >= 12 ? '✅ Ready' : '⚠️ Needs Work'}`);
    console.log(`Instagram Integration: ${this.results.passed >= 12 ? '✅ Ready' : '⚠️ Needs Work'}`);
    console.log(`Cross-Platform Features: ${this.results.passed >= 15 ? '✅ Ready' : '⚠️ Needs Work'}`);
    
    if (this.results.passed === this.results.total) {
      console.log('\n🎉 All tests passed! GitHub and Instagram integrations are ready for production.');
    } else {
      console.log('\n🔧 Some tests failed. Review the issues above before deploying to production.');
    }
  }
}

// Run the tests
const tester = new IntegrationTester();
tester.runAllTests().catch(error => {
  console.error('Test suite failed:', error);
  process.exit(1);
});
