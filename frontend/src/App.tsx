import { useState, useEffect } from 'react';
import keycloak from './keycloak';
import { config } from './config';
import './App.css';

interface TransactionResult {
  success: boolean;
  message: string;
  data?: {
    subAccountEmail?: string;
    depositAmount?: string;
    depositAsset?: string;
    depositTimestamp?: number;
    transferId?: string;
  };
  error?: string;
}

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string>('');
  const [transactionId, setTransactionId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<TransactionResult | null>(null);

  useEffect(() => {
    // Initialize Keycloak
    keycloak
      .init({
        onLoad: 'check-sso',
        silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html',
        pkceMethod: 'S256',
      })
      .then((auth) => {
        setAuthenticated(auth);
        setLoading(false);

        if (auth && keycloak.tokenParsed) {
          setUserEmail(keycloak.tokenParsed.email || '');
        }

        // Setup token refresh
        if (auth) {
          setInterval(() => {
            keycloak.updateToken(70).catch(() => {
              console.error('Failed to refresh token');
              keycloak.logout();
            });
          }, 60000);
        }
      })
      .catch(() => {
        setLoading(false);
        console.error('Authentication failed');
      });
  }, []);

  const handleLogin = () => {
    keycloak.login();
  };

  const handleLogout = () => {
    keycloak.logout();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setResult(null);

    try {
      const response = await fetch(`${config.api.baseUrl}/api/transaction/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keycloak.token}`,
        },
        body: JSON.stringify({ transactionId }),
      });

      const data = await response.json();
      setResult(data);
    } catch (error) {
      setResult({
        success: false,
        message: 'Failed to connect to the server. Please try again.',
        error: 'NETWORK_ERROR',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="app">
        <div className="card">
          <div className="loading">
            <div className="spinner"></div>
            <p>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="app">
        <div className="card">
          <div className="header">
            <h1>Binance Sub-Account Deposit</h1>
            <p>Process Binance Pay deposits to your sub-account</p>
          </div>
          <div className="login-container">
            <p style={{ marginBottom: '20px', color: '#666' }}>
              Please login with your Google account to continue
            </p>
            <button className="login-btn" onClick={handleLogin}>
              Login with Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="card">
        <div className="header">
          <h1>Binance Sub-Account Deposit</h1>
          <p>Process Binance Pay deposits to your sub-account</p>
        </div>

        <div className="user-info">
          <p>
            Logged in as: <strong>{userEmail}</strong>
          </p>
          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>

        {result && (
          <div className={`alert ${result.success ? 'alert-success' : 'alert-error'}`}>
            <p>{result.message}</p>
            {result.success && result.data && (
              <div className="result-details">
                <h3>Transfer Details</h3>
                <p>
                  <strong>Sub-Account:</strong> {result.data.subAccountEmail}
                </p>
                <p>
                  <strong>Amount:</strong> {result.data.depositAmount} {result.data.depositAsset}
                </p>
                <p>
                  <strong>Transfer ID:</strong> {result.data.transferId}
                </p>
                {result.data.depositTimestamp && (
                  <p>
                    <strong>Deposit Time:</strong>{' '}
                    {new Date(result.data.depositTimestamp).toLocaleString()}
                  </p>
                )}
              </div>
            )}
            {!result.success && result.error === 'DUPLICATE_TRANSFER' && (
              <div className="result-details">
                <p style={{ marginTop: '10px', fontSize: '13px' }}>
                  Please contact support directly to resolve this issue.
                </p>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="transactionId">Binance Pay Transaction ID</label>
            <input
              type="text"
              id="transactionId"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              placeholder="Enter your transaction ID"
              required
              disabled={processing}
            />
          </div>

          <button type="submit" className="submit-btn" disabled={processing}>
            {processing ? 'Processing...' : 'Process Transaction'}
          </button>
        </form>

        <div className="alert alert-info" style={{ marginTop: '30px' }}>
          <p style={{ fontSize: '12px', margin: 0 }}>
            <strong>How it works:</strong>
          </p>
          <ol style={{ marginTop: '10px', marginLeft: '20px', fontSize: '12px' }}>
            <li>Enter your Binance Pay transaction ID</li>
            <li>We verify your sub-account exists</li>
            <li>We locate the deposit in the main account</li>
            <li>We check for duplicate transfers</li>
            <li>We transfer the funds to your sub-account</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export default App;
