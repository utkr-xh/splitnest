const { app, request, useTestDatabase, registerUser } = require('../helpers/testApp');
const User = require('../../src/models/User');

useTestDatabase();

describe('W1 · auth', () => {
  it('registers, logs in and reads /me', async () => {
    const register = await request(app)
      .post('/api/auth/register')
      .send({ name: '  Utkarsh ', email: 'Utkarsh@Example.com', password: 'password123' });

    expect(register.status).toBe(201);
    expect(register.body.success).toBe(true);
    expect(register.body.data.user).toMatchObject({ name: 'Utkarsh', email: 'utkarsh@example.com' });
    expect(register.body.data.user.passwordHash).toBeUndefined();
    expect(register.body.data.token).toEqual(expect.any(String));

    // Database: the password is hashed, never stored as plain text.
    const stored = await User.findOne({ email: 'utkarsh@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('password123');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'UTKARSH@example.com', password: 'password123' });
    expect(login.status).toBe(200);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('utkarsh@example.com');
  });

  it('rejects a duplicate email with 409', async () => {
    const body = { name: 'A User', email: 'dup@test.dev', password: 'password123' };
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(await User.countDocuments({ email: 'dup@test.dev' })).toBe(1);
  });

  it('returns field errors for invalid registration input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: '123' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['email', 'name', 'password']);
    expect(await User.countDocuments()).toBe(0);
  });

  it('uses the same 401 for a wrong password and an unknown email', async () => {
    const { user } = await registerUser();
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-pass' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'whatever1' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('requires a valid token for protected routes', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt');
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 400 for malformed JSON instead of crashing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
