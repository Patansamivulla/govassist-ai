"""Locust load test specification for GovAssist AI 2.0 backend & web API endpoints."""
from locust import HttpUser, between, task


class GovAssistCitizenUser(HttpUser):
    wait_time = between(0.5, 2.0)

    def on_start(self):
        resp = self.client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Load Test Citizen",
                "email": f"load-{id(self)}@example.org",
                "password": "LoadTestPassword123",
                "preferred_language": "en",
            },
        )
        if resp.status_code == 200:
            token = resp.json().get("access_token")
            self.headers = {"Authorization": f"Bearer {token}"}
        else:
            self.headers = {}

    @task(3)
    def browse_states_and_schemes(self):
        self.client.get("/api/v1/jurisdictions/states-uts")
        self.client.get("/api/v1/schemes?state_ut_id=st-ap&include_central=true")

    @task(2)
    def evaluate_recommendations_and_benefits(self):
        if self.headers:
            self.client.get("/api/v1/recommendations?lang=en", headers=self.headers)
            self.client.get("/api/v1/benefits/estimate", headers=self.headers)

    @task(1)
    def query_grounded_rag_assistant(self):
        if self.headers:
            self.client.post(
                "/api/v1/ai/rag-chat",
                json={"question": "Where to apply for PM-KISAN?", "lang": "en"},
                headers=self.headers,
            )
