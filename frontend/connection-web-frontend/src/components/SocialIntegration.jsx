import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { 
  Linkedin, 
  Twitter, 
  Github, 
  Plus, 
  Trash2, 
  RefreshCw, 
  CheckCircle, 
  AlertCircle, 
  Clock,
  Users,
  TrendingUp,
  Settings,
  ExternalLink
} from 'lucide-react';

const API_BASE = 'https://connection-web-api.bruteforce.workers.dev/api';

const platformConfig = {
  linkedin: {
    name: 'LinkedIn',
    icon: Linkedin,
    color: 'bg-blue-600 hover:bg-blue-700',
    description: 'Connect your professional network'
  },
  twitter: {
    name: 'Twitter/X',
    icon: Twitter,
    color: 'bg-gray-900 hover:bg-gray-800',
    description: 'Import your social connections'
  },
  github: {
    name: 'GitHub',
    icon: Github,
    color: 'bg-gray-800 hover:bg-gray-900',
    description: 'Connect your developer network'
  }
};

export function SocialIntegration({ userId = 'demo_user', onConnectionsUpdated }) {
  const [accounts, setAccounts] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(null);
  const [syncing, setSyncing] = useState(null);

  useEffect(() => {
    loadData();
  }, [userId]);

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        loadAccounts(),
        loadJobs(),
        loadStats()
      ]);
    } catch (error) {
      toast.error('Failed to load social media data');
    } finally {
      setLoading(false);
    }
  };

  const loadAccounts = async () => {
    try {
      const response = await fetch(`${API_BASE}/social/accounts?user_id=${userId}`);
      const data = await response.json();
      if (data.success) {
        setAccounts(data.data);
      }
    } catch (error) {
      console.error('Failed to load accounts:', error);
    }
  };

  const loadJobs = async () => {
    try {
      const response = await fetch(`${API_BASE}/social/jobs?user_id=${userId}&limit=10`);
      const data = await response.json();
      if (data.success) {
        setJobs(data.data);
      }
    } catch (error) {
      console.error('Failed to load jobs:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/social/stats?user_id=${userId}`);
      const data = await response.json();
      if (data.success) {
        setStats(data.data);
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const connectAccount = async (platform) => {
    try {
      setConnecting(platform);
      
      const response = await fetch(`${API_BASE}/social/auth/initiate?user_id=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          redirect_url: window.location.href
        })
      });

      const data = await response.json();
      if (data.success) {
        // Open OAuth flow in new window
        const authWindow = window.open(
          data.data.auth_url,
          'social_auth',
          'width=600,height=700,scrollbars=yes,resizable=yes'
        );

        // Listen for auth completion
        const checkClosed = setInterval(() => {
          if (authWindow.closed) {
            clearInterval(checkClosed);
            setConnecting(null);
            loadData(); // Refresh data
            toast.success(`${platformConfig[platform].name} account connected!`);
          }
        }, 1000);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      setConnecting(null);
      toast.error(`Failed to connect ${platformConfig[platform].name}: ${error.message}`);
    }
  };

  const syncConnections = async (accountId, platform) => {
    try {
      setSyncing(accountId);
      
      const response = await fetch(`${API_BASE}/social/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          social_account_id: accountId,
          options: {
            limit: 100,
            include_metadata: true
          }
        })
      });

      const data = await response.json();
      if (data.success) {
        toast.success(
          `Sync completed! Found ${data.data.connections_found} new connections from ${platformConfig[platform].name}`
        );
        loadData();
        if (onConnectionsUpdated) {
          onConnectionsUpdated();
        }
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      toast.error(`Sync failed: ${error.message}`);
    } finally {
      setSyncing(null);
    }
  };

  const disconnectAccount = async (accountId, platform) => {
    if (!confirm(`Are you sure you want to disconnect your ${platformConfig[platform].name} account?`)) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/social/accounts/${accountId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      if (data.success) {
        toast.success(`${platformConfig[platform].name} account disconnected`);
        loadData();
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      toast.error(`Failed to disconnect account: ${error.message}`);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'expired':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getJobStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-50';
      case 'running':
        return 'text-blue-600 bg-blue-50';
      case 'failed':
        return 'text-red-600 bg-red-50';
      case 'pending':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading social media integration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Social Media Integration</h2>
          <p className="text-gray-600 mt-1">
            Connect your social accounts to automatically discover and map your network connections
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </button>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Connected Accounts</p>
                <p className="text-2xl font-bold text-gray-900">{stats.accounts.total_accounts}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Connections Discovered</p>
                <p className="text-2xl font-bold text-gray-900">{stats.discovery.total_connections_discovered}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Settings className="w-6 h-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Discovery Jobs</p>
                <p className="text-2xl font-bold text-gray-900">{stats.discovery.completed_jobs}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connected Accounts */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Connected Accounts</h3>
        </div>
        <div className="p-6">
          {accounts.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No social accounts connected yet</p>
              <p className="text-sm text-gray-500">Connect your social media accounts to start discovering connections</p>
            </div>
          ) : (
            <div className="space-y-4">
              {accounts.map((account) => {
                const config = platformConfig[account.platform];
                const Icon = config?.icon || Users;
                
                return (
                  <div key={account.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className={`p-2 rounded-lg ${config?.color || 'bg-gray-600'}`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-medium text-gray-900">{account.display_name}</h4>
                          {getStatusIcon(account.token_status)}
                        </div>
                        <p className="text-sm text-gray-600">{config?.name || account.platform}</p>
                        {account.last_sync_at && (
                          <p className="text-xs text-gray-500">
                            Last sync: {new Date(account.last_sync_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <a
                        href={account.profile_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                        title="View profile"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      <button
                        onClick={() => syncConnections(account.id, account.platform)}
                        disabled={syncing === account.id || account.token_status === 'expired'}
                        className="flex items-center px-3 py-1 text-sm font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {syncing === account.id ? (
                          <RefreshCw className="w-4 h-4 animate-spin mr-1" />
                        ) : (
                          <RefreshCw className="w-4 h-4 mr-1" />
                        )}
                        Sync
                      </button>
                      <button
                        onClick={() => disconnectAccount(account.id, account.platform)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Disconnect account"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add New Account */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Connect New Account</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(platformConfig).map(([platform, config]) => {
              const Icon = config.icon;
              const isConnected = accounts.some(acc => acc.platform === platform);
              const isConnecting = connecting === platform;
              
              return (
                <button
                  key={platform}
                  onClick={() => connectAccount(platform)}
                  disabled={isConnected || isConnecting}
                  className={`
                    flex items-center justify-center p-4 border-2 border-dashed rounded-lg transition-all
                    ${isConnected 
                      ? 'border-green-200 bg-green-50 cursor-not-allowed' 
                      : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
                    }
                    ${isConnecting ? 'opacity-50 cursor-not-allowed' : ''}
                  `}
                >
                  <div className="text-center">
                    {isConnecting ? (
                      <RefreshCw className="w-8 h-8 text-gray-400 mx-auto mb-2 animate-spin" />
                    ) : (
                      <Icon className={`w-8 h-8 mx-auto mb-2 ${isConnected ? 'text-green-600' : 'text-gray-600'}`} />
                    )}
                    <h4 className={`font-medium ${isConnected ? 'text-green-900' : 'text-gray-900'}`}>
                      {config.name}
                    </h4>
                    <p className={`text-sm ${isConnected ? 'text-green-600' : 'text-gray-600'}`}>
                      {isConnected ? 'Connected' : isConnecting ? 'Connecting...' : config.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Discovery Jobs */}
      {jobs.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Recent Discovery Jobs</h3>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {jobs.slice(0, 5).map((job) => (
                <div key={job.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${getJobStatusColor(job.status)}`}>
                      {job.status}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{job.account_name}</p>
                      <p className="text-sm text-gray-600">
                        {job.connections_found} connections found
                        {job.duplicates_found > 0 && ` (${job.duplicates_found} duplicates)`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">
                      {new Date(job.created_at).toLocaleDateString()}
                    </p>
                    {job.duration_minutes && (
                      <p className="text-xs text-gray-500">
                        {job.duration_minutes}min
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
