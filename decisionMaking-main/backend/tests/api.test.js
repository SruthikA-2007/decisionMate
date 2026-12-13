const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');

let mongod;
let app;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('Auth, ownership isolation, validation, status & results REST endpoints', async () => {
  // Unauthenticated access returns 401
  const unauthRes = await request(app).get('/api/decisions');
  assert.equal(unauthRes.status, 401);

  // Register User A
  const regA = await request(app).post('/api/auth/register').send({
    name: 'Avery Mercer',
    email: 'avery.owner@decidemate.test',
    password: 'sunsetPassword123',
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.body.token;
  const userAId = regA.body.user.id;

  // Newly registered user starts with clean empty workspace (no hardcoded sample decisions)
  const initialList = await request(app)
    .get('/api/decisions')
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(initialList.status, 200);
  assert.equal(initialList.body.decisions.length, 0);

  // Duplicate email returns 409
  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Avery Duplicate',
    email: 'avery.owner@decidemate.test',
    password: 'sunsetPassword123',
  });
  assert.equal(dupRes.status, 409);

  // Login works and invalid password returns 401
  const badLogin = await request(app).post('/api/auth/login').send({
    email: 'avery.owner@decidemate.test',
    password: 'wrongpassword',
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request(app).post('/api/auth/login').send({
    email: 'avery.owner@decidemate.test',
    password: 'sunsetPassword123',
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.body.token);

  // Register User B (without seeded examples)
  const regB = await request(app).post('/api/auth/register').send({
    name: 'Morgan Lee',
    email: 'morgan.other@decidemate.test',
    password: 'sunsetPassword123',
    seedExamples: false,
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.body.token;

  // Validation: rating outside 1-10 returns 400
  const invalidRatingRes = await request(app)
    .post('/api/decisions')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      title: 'Invalid Rating Check',
      criteria: [{ key: 'c1', name: 'Quality', weight: 100 }],
      options: [{ key: 'o1', name: 'Option 1', scores: { c1: 15 } }],
    });
  assert.equal(invalidRatingRes.status, 400);

  // Create valid decision for User A -> persists userId and calculatedResults
  const createRes = await request(app)
    .post('/api/decisions')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      title: 'Workspace Desk Setup',
      description: 'Compare two ergonomic desk setups',
      criteria: [
        { key: 'comfort', name: 'Ergonomics', weight: 60 },
        { key: 'price', name: 'Price Value', weight: 40 },
      ],
      options: [
        { key: 'standing', name: 'Standing Frame', scores: { comfort: 9, price: 6 } },
        { key: 'fixed', name: 'Fixed Wood Desk', scores: { comfort: 6, price: 9 } },
      ],
    });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.decision.userId, userAId);
  assert.equal(createRes.body.decision.calculatedResults.rankings[0].score, 7.8);

  const createdId = createRes.body.decision.id;

  // Ownership check: User B cannot view, edit, update status, save results, or delete User A's decision
  const bGet = await request(app)
    .get(`/api/decisions/${createdId}`)
    .set('Authorization', `Bearer ${tokenB}`);
  assert.equal(bGet.status, 404);

  const bPut = await request(app)
    .put(`/api/decisions/${createdId}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ title: 'Hijacked' });
  assert.equal(bPut.status, 404);

  const bStatus = await request(app)
    .patch(`/api/decisions/${createdId}/status`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ status: 'completed' });
  assert.equal(bStatus.status, 404);

  const bDelete = await request(app)
    .delete(`/api/decisions/${createdId}`)
    .set('Authorization', `Bearer ${tokenB}`);
  assert.equal(bDelete.status, 404);

  // User A saves updated comparison results
  const resultsRes = await request(app)
    .put(`/api/decisions/${createdId}/results`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      criteria: [
        { key: 'comfort', name: 'Ergonomics', weight: 20 },
        { key: 'price', name: 'Price Value', weight: 80 },
      ],
      options: [
        { key: 'standing', name: 'Standing Frame', scores: { comfort: 9, price: 6 } },
        { key: 'fixed', name: 'Fixed Wood Desk', scores: { comfort: 6, price: 9 } },
      ],
    });
  assert.equal(resultsRes.status, 200);
  assert.equal(resultsRes.body.calculatedResults.rankings[0].key, 'fixed');
  assert.equal(resultsRes.body.calculatedResults.rankings[0].score, 8.4);

  // Invalid status returns 400
  const badStatus = await request(app)
    .patch(`/api/decisions/${createdId}/status`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ status: 'unknown-status' });
  assert.equal(badStatus.status, 400);

  // Valid status update returns 200
  const goodStatus = await request(app)
    .patch(`/api/decisions/${createdId}/status`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ status: 'completed' });
  assert.equal(goodStatus.status, 200);
  assert.equal(goodStatus.body.decision.status, 'completed');

  // Invalid ObjectId returns 400
  const badId = await request(app)
    .get('/api/decisions/not-an-object-id')
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(badId.status, 400);

  // User A deletes their own decision
  const delRes = await request(app)
    .delete(`/api/decisions/${createdId}`)
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(delRes.status, 200);
});
