const axios = require('axios');

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || 'http://localhost:5001';
const TIMEOUT = 15000;

const recognize = async (imageBase64, societyCode) => {
  try {
    const res = await axios.post(`${FACE_SERVICE_URL}/recognize`, {
      image: imageBase64,
      societyCode,
    }, { timeout: TIMEOUT });
    return res.data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      console.warn('⚠️ Face service unavailable at', FACE_SERVICE_URL);
      return { matched: false, error: 'service_unavailable' };
    }
    console.error('Face recognize error:', err.message);
    return { matched: false, error: err.message };
  }
};

const enroll = async (imageBase64, personId, name, societyCode, flatNumber) => {
  try {
    const res = await axios.post(`${FACE_SERVICE_URL}/enroll`, {
      image: imageBase64,
      personId,
      name,
      societyCode,
      flatNumber,
    }, { timeout: 30000 });
    return res.data;
  } catch (err) {
    console.error('Face enroll error:', err.message);
    return { success: false, error: err.message };
  }
};

const removeEnrollment = async (personId) => {
  try {
    const res = await axios.delete(`${FACE_SERVICE_URL}/enroll/${personId}`, { timeout: TIMEOUT });
    return res.data;
  } catch (err) {
    console.error('Face removal error:', err.message);
    return { success: false, error: err.message };
  }
};

const matchFace = async (imageBase64, societyCode) => {
  try {
    const res = await axios.post(`${FACE_SERVICE_URL}/match`, {
      image: imageBase64,
      societyCode,
    }, { timeout: TIMEOUT });
    return res.data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      console.warn('⚠️ Face service unavailable at', FACE_SERVICE_URL);
      return { matched: false, error: 'service_unavailable' };
    }
    console.error('Face match error:', err.message);
    return { matched: false, error: err.message };
  }
};

const isHealthy = async () => {
  try {
    const res = await axios.get(`${FACE_SERVICE_URL}/health`, { timeout: 3000 });
    return res.status === 200;
  } catch (_) {
    return false;
  }
};

module.exports = { recognize, enroll, removeEnrollment, matchFace, isHealthy };
