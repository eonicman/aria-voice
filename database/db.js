// QuickChek Voice AI - Database Module
// Simple SQLite wrapper for caller memory

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const crypto = require('crypto');

const DB_PATH = process.env.QC_DB_PATH || '/home/eonicman/.openclaw/workspace/projects/quickchek-voice/database/calls.db';

class CallerDatabase {
    constructor() {
        this.db = new sqlite3.Database(DB_PATH);
        this.init();
    }

    init() {
        const schema = require('fs').readFileSync(
            path.join(__dirname, 'schema.sql'), 
            'utf8'
        );
        this.db.exec(schema);
    }

    // Hash phone number for privacy
    hashPhone(phone) {
        return crypto.createHash('sha256').update(phone).digest('hex');
    }

    // Get or create caller
    async getOrCreateCaller(phoneNumber, businessCode = 'qc') {
        const phoneHash = this.hashPhone(phoneNumber);
        const last4 = phoneNumber.slice(-4);

        return new Promise((resolve, reject) => {
            // Get business_id
            this.db.get(
                'SELECT id FROM businesses WHERE business_code = ?',
                [businessCode],
                (err, business) => {
                    if (err) return reject(err);
                    if (!business) return reject(new Error('Business not found'));

                    // Try to get existing caller
                    this.db.get(
                        `SELECT c.*, b.business_name, b.business_type 
                         FROM callers c 
                         JOIN businesses b ON c.business_id = b.id
                         WHERE c.phone_hash = ? AND c.business_id = ?`,
                        [phoneHash, business.id],
                        (err, caller) => {
                            if (err) return reject(err);

                            if (caller) {
                                // Update last_call_at
                                this.db.run(
                                    `UPDATE callers 
                                     SET last_call_at = CURRENT_TIMESTAMP,
                                         total_calls = total_calls + 1
                                     WHERE id = ?`,
                                    [caller.id]
                                );
                                resolve({ ...caller, isNew: false });
                            } else {
                                // Create new caller
                                this.db.run(
                                    `INSERT INTO callers (phone_hash, phone_last4, business_id, language)
                                     VALUES (?, ?, ?, ?)`,
                                    [phoneHash, last4, business.id, 'en'],
                                    function(err) {
                                        if (err) return reject(err);
                                        resolve({
                                            id: this.lastID,
                                            phone_last4: last4,
                                            language: 'en',
                                            total_calls: 1,
                                            preferences: {},
                                            isNew: true
                                        });
                                    }
                                );
                            }
                        }
                    );
                }
            );
        });
    }

    // Get caller history (last 5 calls)
    async getCallerHistory(callerId, limit = 5) {
        return new Promise((resolve, reject) => {
            this.db.all(
                `SELECT * FROM calls 
                 WHERE caller_id = ? 
                 ORDER BY started_at DESC 
                 LIMIT ?`,
                [callerId, limit],
                (err, rows) => {
                    if (err) return reject(err);
                    resolve(rows || []);
                }
            );
        });
    }

    // Get frequent orders
    async getFrequentOrders(callerId) {
        return new Promise((resolve, reject) => {
            this.db.all(
                `SELECT items_ordered FROM calls 
                 WHERE caller_id = ? AND items_ordered IS NOT NULL
                 ORDER BY started_at DESC 
                 LIMIT 10`,
                [callerId],
                (err, rows) => {
                    if (err) return reject(err);
                    
                    // Count frequency
                    const itemCounts = {};
                    rows.forEach(row => {
                        const items = JSON.parse(row.items_ordered || '[]');
                        items.forEach(item => {
                            itemCounts[item] = (itemCounts[item] || 0) + 1;
                        });
                    });

                    // Return top 3
                    const sorted = Object.entries(itemCounts)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 3)
                        .map(([item, count]) => item);

                    resolve(sorted);
                }
            );
        });
    }

    // Log a call
    async logCall(callData) {
        const {
            callerId,
            businessId,
            callSid,
            agentId,
            intent,
            itemsOrdered,
            outcome,
            sentiment,
            transcript
        } = callData;

        return new Promise((resolve, reject) => {
            this.db.run(
                `INSERT INTO calls (caller_id, business_id, call_sid, agent_id, intent, 
                                  items_ordered, outcome, sentiment, transcript)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [callerId, businessId, callSid, agentId, intent,
                 JSON.stringify(itemsOrdered || []), outcome, sentiment, transcript],
                function(err) {
                    if (err) return reject(err);
                    resolve({ id: this.lastID });
                }
            );
        });
    }

    // Close database
    close() {
        this.db.close();
    }
}

module.exports = { CallerDatabase };
