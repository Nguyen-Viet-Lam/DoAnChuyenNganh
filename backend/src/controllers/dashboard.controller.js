const dashboardService = require('../services/dashboard.service');
const { sendErrorResponse } = require('../utils/appError');

async function getMyDashboard(req, res) {
  try {
    const data = await dashboardService.getUserDashboard(req.user.sub);
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải dashboard người dùng');
  }
}

async function getAdminDashboard(req, res) {
  try {
    const data = await dashboardService.getAdminDashboard();
    return res.json({ data });
  } catch (error) {
    return sendErrorResponse(res, error, 'Không thể tải dashboard quản trị');
  }
}

module.exports = {
  getAdminDashboard,
  getMyDashboard,
};

