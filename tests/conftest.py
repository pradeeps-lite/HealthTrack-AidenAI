import os
import tempfile
import pytest
from fastapi.testclient import TestClient

@pytest.fixture(scope="session")
def app_client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
    from backend.app import database
    from backend.app import main
    database.Base.metadata.create_all(bind=database.engine)
    yield main.app, database, db_path
    database.Base.metadata.drop_all(bind=database.engine)
    os.unlink(db_path)

@pytest.fixture
def client(app_client):
    app, database, _ = app_client
    database.Base.metadata.drop_all(bind=database.engine)
    database.Base.metadata.create_all(bind=database.engine)
    with TestClient(app) as test_client:
        yield test_client
