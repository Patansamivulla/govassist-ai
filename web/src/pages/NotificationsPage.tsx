import React, { useEffect, useState } from "react";
import { Button, Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import { Check } from "@mui/icons-material";
import { useLanguage } from "../context/LanguageContext";
import { govApi } from "../services/api";
import { NotificationItem } from "../types";

export const NotificationsPage: React.FC = () => {
  const { t } = useLanguage();
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = () => govApi.listNotifications().then(setItems);

  useEffect(() => {
    load();
  }, []);

  return (
    <Stack spacing={2}>
      <Typography variant="h4">{t("notificationsTitle")}</Typography>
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
