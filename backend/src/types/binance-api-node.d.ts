declare module 'binance-api-node' {
  export interface BinanceClient {
    subAccountList(): Promise<any>;
    depositHistory(options?: any): Promise<any[]>;
    withdrawHistory(options?: any): Promise<any[]>;
    universalTransfer(options: any): Promise<any>;
    subAccountTransfer(options: any): Promise<any>;
  }

  export default function Binance(options: { apiKey: string; apiSecret: string }): BinanceClient;
}
