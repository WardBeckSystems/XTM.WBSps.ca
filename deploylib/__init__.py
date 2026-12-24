# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The parts of deploy.py that run in threads (user, 2026-12-19: "I would like the deploy to be more modular but local
so threads do the chunks").

  chunks.py     a pool of threads that runs named chunks (commands), each with its own log, and says each result
  local_ci.py   the checks of .github/workflows/ci.yml as chunks, run here on the deploy's own build: no waiting for
                GitHub before the upload
  changed_views.py  the short check of a minor revision: the views the change touched
  upload.py     the FTPS upload in lanes: several connections at once, the root entry files last, in order
"""
