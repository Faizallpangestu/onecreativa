import { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";

export default function useBudgetRequests(month = "", monthBy = "period") {
  const [requests, setRequests] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [permissions, setPermissions] = useState({
    can_submit: false,
    can_approve: false,
    can_self_approve: false,
    actor_id: 0,
    actor_name: "",
    actor_role: "",
  });
  const [csrfToken, setCsrfToken] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const requestRef = useRef(null);

  const refresh = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    try {
      const response = await axios.get("/api/budgets.php", {
        params: { month, month_by: monthBy, _t: Date.now() },
        signal: controller.signal,
      });
      if (response.data?.status !== "success" || !Array.isArray(response.data.data)) {
        throw new Error(response.data?.message || "Respons RAB tidak valid.");
      }
      if (requestRef.current !== controller || controller.signal.aborted) return;

      try {
        localStorage.removeItem("custom_saved_budgets");
        localStorage.removeItem("deleted_budget_ids");
      } catch {
        // Ignore storage cleanup errors
      }

      setRequests(response.data.data);
      if (Array.isArray(response.data.departments)) {
        setDepartments(response.data.departments);
      }
      const perm = response.data.permissions || {};
      setPermissions({
        can_submit: Boolean(perm.can_submit),
        can_approve: Boolean(perm.can_approve),
        can_self_approve: Boolean(perm.can_self_approve),
        actor_id: Number(perm.actor_id || 0),
        actor_name: perm.actor_name || "",
        actor_role: perm.actor_role || "",
      });
      setCsrfToken(response.data.csrf_token || "");
      setUpdatedAt(new Date());
      setError("");
      setNeedsLogin(false);
    } catch (err) {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Gagal memuat data anggaran dari server database.";
      setError(msg);
      setNeedsLogin(status === 401);
    } finally {
      if (requestRef.current === controller && !controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [month, monthBy]);

  useEffect(() => {
    const visibleRefresh = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const handleBudgetSignal = () => {
      void refresh();
    };
    void refresh();
    window.addEventListener("focus", visibleRefresh);
    window.addEventListener("finance_budgets_updated", handleBudgetSignal);
    let bc = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel("finance_budgets_channel");
        bc.onmessage = handleBudgetSignal;
      } catch {
        bc = null;
      }
    }
    const timer = window.setInterval(visibleRefresh, 60000);
    return () => {
      requestRef.current?.abort();
      window.removeEventListener("focus", visibleRefresh);
      window.removeEventListener("finance_budgets_updated", handleBudgetSignal);
      if (bc) bc.close();
      window.clearInterval(timer);
    };
  }, [refresh]);

  return {
    requests,
    departments,
    permissions,
    csrfToken,
    isLoading,
    error,
    needsLogin,
    updatedAt,
    refresh,
  };
}
