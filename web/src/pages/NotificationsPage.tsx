import React, { useEffect, useState } from "react";
import { Alert, Button, Card, CardContent, Chip, Link, Stack, Typography } from "@mui/material";
import { Check, EventAvailable } from "@mui/icons-material";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { NotificationItem } from "../types";

export const NotificationsPage: React.FC = () => {
  const { t } = useLanguage();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [reminders, setReminders] = useState<
    Array<{ scheme_id: string; scheme_name: string; application_deadline: string; official_source_url: string }>
  >([]);
  const [advisory, setAdvisory] = useState("");

  const load = () => {
    govApi.listNotifications().then(setItems);
    govApi
      .getNotificationReminders()
      .then((res) => {
        setReminders(res.reminders || []);
        setAdvisory(res.advisory || "");
      })
      .catch(() => {
        setReminders([]);
      });
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Stack spacing={2.5}>
      <Typography variant="h4">{t("notificationsTitle")}</Typography>

      {reminders.length > 0 && (
        <Card>
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center" mb={1}>
              <EventAvailable color="primary" />
              <Typography variant="h6">Verified Application Deadline Reminders</Typography>
            </Stack>
            {advisory && (
              <Alert severity="info" sx={{ mb: 1.5 }}>
                {advisory}
              </Alert>
            )}
            <Stack spacing={1}>
              {reminders.map((r) => (
                <Typography key={r.scheme_id} variant="body2">
                  • <strong>{r.scheme_name}</strong> — Deadline: {r.application_deadline} (
                  <Link href={r.official_source_url} target="_blank" rel="noopener noreferrer">
                    Official Notice
                  </Link>
                  )
                </Typography>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      {items.map((n) => (
        <Card key={n.id} sx={{ bgcolor: n.is_read ? "#FFFFFF" : "#EFF6FF" }}>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip label={n.category} size="small" color="primary" variant="outlined" />
                <Typography variant="subtitle1" fontWeight={700}>
                  {n.title}
                </Typography>
              </Stack>
              {!n.is_read && (
                <Button
                  size="small"
                  startIcon={<Check />}
                  onClick={async () => {
                    await govApi.markNotificationRead(n.id);
                    load();
                  }}
                >
                  {t("markRead")}
                </Button>
              )}
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {n.message}
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};
