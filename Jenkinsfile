pipeline {
  agent any
  options {
    disableConcurrentBuilds()
    timeout(time: 25, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '20'))
    skipDefaultCheckout(true)
  }
  triggers { pollSCM('H/5 * * * *') }
  stages {
    stage('Checkout main') {
      steps {
        deleteDir()
        checkout scm
        sh 'git rev-parse HEAD > .revision'
      }
    }
    stage('Validate') {
      steps {
        sh '''
          set -eu
          for f in *.js public/*.js; do node --check "$f"; done
          node -e "require('./example.json')"
          sh -n start.sh
          test -s compose.yaml
          test -s Dockerfile
        '''
      }
    }
    stage('Build, deploy and verify') {
      steps {
        sh 'sudo -n /usr/local/sbin/cvlens-deploy "$(cat .revision)"'
      }
    }
  }
  post { always { deleteDir() } }
}
