// Type declarations for third-party modules without bundled types

declare module 'react-native-background-timer' {
    interface BackgroundTimer {
        setInterval(callback: () => void, delay: number): number;
        clearInterval(intervalId: number): void;
        setTimeout(callback: () => void, delay: number): number;
        clearTimeout(timeoutId: number): void;
        start(delay?: number): void;
        stop(): void;
        runBackgroundTimer(callback: () => void, delay: number): void;
        stopBackgroundTimer(): void;
    }

    const backgroundTimer: BackgroundTimer;
    export default backgroundTimer;
}

declare module 'react-native-sqlite-storage' {
    interface SQLiteDatabase {
        executeSql(sql: string, params?: any[]): Promise<[ResultSet]>;
        transaction(fn: (tx: Transaction) => void): Promise<void>;
        close(): Promise<void>;
    }

    interface Transaction {
        executeSql(sql: string, params?: any[]): void;
    }

    interface ResultSet {
        rows: {
            length: number;
            item(index: number): any;
            raw(): any[];
        };
        rowsAffected: number;
        insertId: number;
    }

    function openDatabase(params: {
        name: string;
        version?: string;
        displayName?: string;
        size?: number;
        location?: string;
    }): Promise<SQLiteDatabase>;

    function enablePromise(enable: boolean): void;

    export { SQLiteDatabase, Transaction, ResultSet };
    export default { openDatabase, enablePromise };
}
